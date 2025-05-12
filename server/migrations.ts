import { pool } from './db';
import { sql } from 'drizzle-orm';

export async function migrateDatabase() {
  try {
    console.log('Running database migrations...');
    
    // Add formula fields to facts table
    await pool.query(`
      ALTER TABLE facts 
      ADD COLUMN IF NOT EXISTS formula_definition JSONB,
      ADD COLUMN IF NOT EXISTS formula_type TEXT,
      ADD COLUMN IF NOT EXISTS aggregation TEXT;
    `);
    
    console.log('Successfully added formula fields to facts table');
    
    // Additional migrations could be added here in the future
    
    console.log('Database migrations completed successfully');
  } catch (error) {
    console.error('Error during database migration:', error);
    throw error;
  }
}