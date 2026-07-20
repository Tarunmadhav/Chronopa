import { Pool } from 'pg';
import { withUser } from '../db/client';
import { pool as db } from '../db/client';
import { encryptField, decryptField } from '../utils/encryption';
import { sanitize } from '../utils/sanitize';

interface Task {
  id: string;
  user_id: string;
  title: string;
  notes?: string;
  priority: 'high' | 'medium' | 'low';
  due_date?: Date;
  linked_event_id?: string;
  completed: boolean;
  completed_at?: Date;
  created_at: Date;
  updated_at: Date;
}

interface TaskCreateInput {
  title: string;
  notes?: string;
  priority?: 'high' | 'medium' | 'low';
  dueDate?: Date;
  linkedEventId?: string;
}

interface TaskUpdateInput extends Partial<TaskCreateInput> {
  completed?: boolean;
}

export class TasksService {
  async create(userId: string, data: TaskCreateInput): Promise<Task> {
    return await withUser(userId, async (client) => {
      const sanitizedTitle = typeof data.title === 'string' ? sanitize(data.title) : data.title;
      const encryptedNotes = encryptField(data.notes, userId);
      const { rows } = await client.query(
        `INSERT INTO tasks (user_id, title, notes, priority, due_date, linked_event_id)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *`,
        [
          userId,
          sanitizedTitle,
          encryptedNotes,
          data.priority ?? 'low',
          data.dueDate ?? null,
          data.linkedEventId ?? null,
        ]
      );
      return rows[0];
    });
  }

  async update(userId: string, id: string, updates: TaskUpdateInput): Promise<Task> {
    const setClauses: string[] = [];
    const values: any[] = [];
    let index = 1;

    if (updates.title !== undefined) {
      setClauses.push(`title = $${index++}`);
      values.push(typeof updates.title === 'string' ? sanitize(updates.title) : updates.title);
    }
    if (updates.notes !== undefined) {
      setClauses.push(`notes = $${index++}`);
      values.push(encryptField(updates.notes, userId));
    }
    if (updates.priority !== undefined) {
      setClauses.push(`priority = $${index++}`);
      values.push(updates.priority);
    }
    if (updates.dueDate !== undefined) {
      setClauses.push(`due_date = $${index++}`);
      values.push(updates.dueDate ?? null);
    }
    if (updates.linkedEventId !== undefined) {
      setClauses.push(`linked_event_id = $${index++}`);
      values.push(updates.linkedEventId ?? null);
    }
    if (updates.completed !== undefined) {
      setClauses.push(`completed = $${index++}`);
      values.push(updates.completed);
      if (updates.completed) {
        setClauses.push(`completed_at = NOW()`);
      } else {
        setClauses.push(`completed_at = NULL`);
      }
    }

    if (setClauses.length === 0) {
      const existing = await this.getById(userId, id);
      if (!existing) {
        throw new Error('Task not found');
      }
      return existing;
    }

    setClauses.push(`updated_at = NOW()`);
    values.push(userId, id);

    const { rows } = await db.query(
      `UPDATE tasks SET ${setClauses.join(', ')} WHERE user_id = $${index++} AND id = $${index++} RETURNING *`,
      values
    );
    return rows[0];
  }

  async delete(userId: string, id: string): Promise<void> {
    await db.query('DELETE FROM tasks WHERE user_id = $1 AND id = $2', [userId, id]);
  }

  async getById(userId: string, id: string): Promise<Task | null> {
    const { rows } = await db.query('SELECT * FROM tasks WHERE user_id = $1 AND id = $2', [userId, id]);
    const task = rows[0] ?? null;
    if (task) {
      return {
        ...task,
        notes: decryptField(task.notes, userId)
      };
    }
    return null;
  }

  async getFilter(userId: string, filter: string): Promise<Task[]> {
    const where = this.getFilterClause(filter);
    const { rows } = await db.query(
      `SELECT * FROM tasks WHERE user_id = $1 AND ${where} ORDER BY due_date ASC NULLS LAST, created_at DESC`,
      [userId]
    );
    // Decrypt notes for each task
    return rows.map(task => ({
      ...task,
      notes: decryptField(task.notes, userId)
    }));
  }

  async getDueToday(userId: string): Promise<Task[]> {
    return this.getFilter(userId, 'today');
  }

  private getFilterClause(filter: string): string {
    switch (filter) {
      case 'today':
        return `due_date >= CURRENT_DATE AND due_date < CURRENT_DATE + INTERVAL '1 day'`;
      case 'overdue':
        return `due_date < CURRENT_DATE AND completed = FALSE`;
      case 'priority:high':
        return `priority = 'high' AND completed = FALSE`;
      case 'priority:medium':
        return `priority = 'medium' AND completed = FALSE`;
      case 'priority:low':
        return `priority = 'low' AND completed = FALSE`;
      case 'all':
      default:
        return `completed = FALSE`;
    }
  }

  async getHistory(userId: string, page: number, limit: number): Promise<{ tasks: Task[]; total: number }> {
    const offset = (page - 1) * limit;
    const [{ rows }, { rows: [{ count }] }] = await Promise.all([
      db.query(
        `SELECT * FROM tasks WHERE user_id = $1 AND completed = TRUE ORDER BY completed_at DESC LIMIT $2 OFFSET $3`,
        [userId, limit, offset]
      ),
      db.query('SELECT COUNT(*) as total FROM tasks WHERE user_id = $1 AND completed = TRUE', [userId]),
    ]);
    // Decrypt notes for each task
    const tasks = rows.map(task => ({
      ...task,
      notes: decryptField(task.notes, userId)
    }));
    return { tasks, total: Number(count) };
  }

  async getStreak(userId: string): Promise<{ current: number; calendar: { date: string; count: number }[] }> {
    // Get distinct dates with completed tasks, ordered descending
    const { rows } = await db.query(
      `SELECT DATE(completed_at) as day, COUNT(*) as count
       FROM tasks
       WHERE user_id = $1 AND completed = TRUE
       GROUP BY day
       ORDER BY day DESC`,
      [userId]
    );

    // Build map of date -> count
    const map = new Map<string, number>();
    for (const r of rows) {
      const dayStr = r.day.toISOString().split('T')[0]; // YYYY-MM-DD
      map.set(dayStr, Number(r.count));
    }

    // Compute streak from today backwards
    let streak = 0;
    const today = new Date();
    while (true) {
      const dayStr = today.toISOString().split('T')[0];
      if (map.has(dayStr)) {
        streak++;
        today.setDate(today.getDate() - 1);
      } else {
        break;
      }
    }

    // Build calendar array for last 30 days (or as needed)
    const calendar: { date: string; count: number }[] = [];
    const startDate = new Date();
    startDate.setDate(today.getDate() + 1); // because today was decremented after loop
    for (let i = 0; i < 30; i++) {
      const date = new Date(startDate);
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];
      calendar.push({
        date: dateStr,
        count: map.get(dateStr) ?? 0,
      });
    }
    calendar.reverse(); // oldest first

    return { current: streak, calendar };
  }

  // Optional: mark task as complete and update streak in one go
  async complete(userId: string, taskId: string): Promise<{ task: Task; streak: number }> {
    // First, mark task as completed
    const updatedTask = await this.update(userId, taskId, { completed: true });
    // Then compute streak
    const { current } = await this.getStreak(userId);
    return { task: updatedTask, streak: current };
  }
}

export const tasksService = new TasksService();