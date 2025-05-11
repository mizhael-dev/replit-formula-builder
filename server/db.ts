import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { sql } from 'drizzle-orm';
import * as schema from "@shared/schema";

// PostgreSQL connection pool
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: false
  }
});

// Create drizzle instance
export const db = drizzle(pool, { schema });

// Initialize database with sample data
export const initializeDatabase = async () => {
  try {
    // First, attempt to drop the existing sales_data table if it exists
    try {
      await db.execute(sql.raw('DROP TABLE IF EXISTS sales_data CASCADE'));
      console.log('Dropped existing sales_data table');
    } catch (dropError) {
      console.error('Error dropping sales_data table:', dropError);
    }

    // Then re-create the table with the new schema
    try {
      await db.execute(sql.raw(`
        CREATE TABLE IF NOT EXISTS sales_data (
          id SERIAL PRIMARY KEY,
          product TEXT NOT NULL,
          brand TEXT NOT NULL,
          category TEXT NOT NULL,
          market TEXT NOT NULL,
          week INTEGER NOT NULL,
          price_point NUMERIC(10,2) NOT NULL,
          units NUMERIC NOT NULL,
          revenue NUMERIC NOT NULL,
          cost_per_unit NUMERIC NOT NULL,
          cost_total NUMERIC NOT NULL
        )
      `));
      console.log('Created sales_data table');
    } catch (createError) {
      console.error('Error creating sales_data table:', createError);
    }

    // Insert the sample data
    await db.execute(sql.raw(`
      INSERT INTO sales_data (product, brand, category, market, week, price_point, units, revenue, cost_per_unit, cost_total)
      VALUES 
        ('ProductA', 'BrandA', 'CategoryA', 'Market1', 1, 20.00, 100.00, 2000.00, 10.00, 1000.00),
        ('ProductA', 'BrandA', 'CategoryA', 'Market1', 1, 15.00, 100.00, 1500.00, 10.00, 1000.00),
        ('ProductB', 'BrandB', 'CategoryA', 'Market1', 1, 20.00, 200.00, 4000.00, 18.00, 3600.00),
        ('ProductC', 'BrandA', 'CategoryB', 'Market1', 1, 15.00, 200.00, 3000.00, 12.00, 2400.00),
        ('ProductD', 'BrandC', 'CategoryB', 'Market1', 1, 10.00, 1.00, 10.00, 25.00, 25.00)
    `));
    console.log('Sample sales data inserted');
    
  } catch (error) {
    console.error('Error initializing database:', error);
  }
};
