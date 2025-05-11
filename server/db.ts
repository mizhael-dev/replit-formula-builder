import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as schema from "@shared/schema";

// PostgreSQL connection pool
const pool = new Pool({
  host: process.env.PGHOST || 'localhost',
  port: parseInt(process.env.PGPORT || '5432'),
  user: process.env.PGUSER || 'postgres',
  password: process.env.PGPASSWORD || 'postgres',
  database: process.env.PGDATABASE || 'postgres',
});

// Create drizzle instance
export const db = drizzle(pool, { schema });

// Initialize database with sample data
export const initializeDatabase = async () => {
  try {
    // Check if sales_data table exists and has data
    const salesDataExists = await db.select().from(schema.salesData).limit(1);
    
    if (salesDataExists.length === 0) {
      // Insert sample data
      await db.insert(schema.salesData).values([
        { product: 'ProductA', market: 'Market1', week: 1, price_point: 19.99, revenue: 100.00, cost: 60.00, units: 10 },
        { product: 'ProductB', market: 'Market2', week: 1, price_point: 29.99, revenue: 150.00, cost: 90.00, units: 15 },
        { product: 'ProductC', market: 'Market1', week: 2, price_point: 24.99, revenue: 200.00, cost: 120.00, units: 20 },
        { product: 'ProductD', market: 'Market3', week: 2, price_point: 39.99, revenue: 300.00, cost: 200.00, units: 25 },
        { product: 'ProductA', market: 'Market2', week: 3, price_point: 19.99, revenue: 80.00, cost: 48.00, units: 8 }
      ]);
      console.log('Sample sales data inserted');
    }
  } catch (error) {
    console.error('Error initializing database:', error);
  }
};
