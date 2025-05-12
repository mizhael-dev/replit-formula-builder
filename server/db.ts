import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { sql } from 'drizzle-orm';
import * as schema from "@shared/schema";
import { migrateDatabase } from './migrations';

// PostgreSQL connection pool
export const pool = new Pool({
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
      
      // Drop the facts-related tables if they exist (in proper order to respect foreign keys)
      await db.execute(sql.raw('DROP TABLE IF EXISTS fact_versions CASCADE'));
      await db.execute(sql.raw('DROP TABLE IF EXISTS active_mappings CASCADE'));
      await db.execute(sql.raw('DROP TABLE IF EXISTS facts CASCADE'));
      console.log('Dropped existing facts tables');
    } catch (dropError) {
      console.error('Error dropping tables:', dropError);
    }

    // Re-create sales_data table with the new schema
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

    // Create facts table with unified schema
    try {
      await db.execute(sql.raw(`
        CREATE TABLE IF NOT EXISTS facts (
          fact_id VARCHAR(100) PRIMARY KEY,
          id_index INTEGER NOT NULL,
          internal_name VARCHAR(100) NOT NULL,
          user_friendly_name VARCHAR(255) NOT NULL,
          calculation TEXT NOT NULL,
          is_core BOOLEAN NOT NULL,
          is_active BOOLEAN NOT NULL DEFAULT FALSE,
          formula_definition JSONB,
          formula_type TEXT,
          aggregation TEXT,
          created_at TIMESTAMP NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMP NOT NULL DEFAULT NOW()
        )
      `));
      console.log('Created facts table');
      
      // Run migrations on existing database for backward compatibility
      await migrateDatabase();

      // Create formulas table
      await db.execute(sql.raw(`
        CREATE TABLE IF NOT EXISTS formulas (
          id SERIAL PRIMARY KEY,
          fact_id VARCHAR(100) REFERENCES facts(fact_id),
          name TEXT NOT NULL UNIQUE,
          type TEXT NOT NULL,
          definition JSONB NOT NULL,
          aggregation TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )
      `));
      console.log('Created formulas table');

      // Create active_mappings table
      await db.execute(sql.raw(`
        CREATE TABLE IF NOT EXISTS active_mappings (
          internal_name VARCHAR(100) PRIMARY KEY,
          fact_id VARCHAR(100) NOT NULL REFERENCES facts(fact_id),
          mapped_at TIMESTAMP NOT NULL DEFAULT NOW(),
          mapped_by VARCHAR(100) NOT NULL
        )
      `));
      console.log('Created active_mappings table');

      // Create fact_versions table
      await db.execute(sql.raw(`
        CREATE TABLE IF NOT EXISTS fact_versions (
          version_id SERIAL PRIMARY KEY,
          fact_id VARCHAR(100) NOT NULL REFERENCES facts(fact_id),
          calculation TEXT NOT NULL,
          user_friendly_name VARCHAR(255) NOT NULL,
          updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
          updated_by VARCHAR(100) NOT NULL
        )
      `));
      console.log('Created fact_versions table');
    } catch (createError) {
      console.error('Error creating facts tables:', createError);
    }

    // Insert the sample data for sales_data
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
    
    // Insert sample core facts
    await db.execute(sql.raw(`
      INSERT INTO facts (fact_id, id_index, internal_name, user_friendly_name, calculation, is_core, is_active)
      VALUES 
        ('1_core_units', 1, 'units', 'Units', 'SUM(units)', TRUE, TRUE),
        ('1_core_revenue', 1, 'revenue', 'Revenue', 'SUM(revenue)', TRUE, TRUE),
        ('1_core_cost_per_unit', 1, 'cost_per_unit', 'Cost per Unit', 'AVG(cost_per_unit)', TRUE, TRUE),
        ('1_core_cost_total', 1, 'cost_total', 'Cost Total', 'SUM(cost_total)', TRUE, TRUE)
    `));
    console.log('Sample core facts inserted');
    
    // Set up active mappings for the core facts
    await db.execute(sql.raw(`
      INSERT INTO active_mappings (internal_name, fact_id, mapped_by)
      VALUES 
        ('units', '1_core_units', 'system'),
        ('revenue', '1_core_revenue', 'system'),
        ('cost_per_unit', '1_core_cost_per_unit', 'system'),
        ('cost_total', '1_core_cost_total', 'system')
    `));
    console.log('Sample active mappings created');
    
  } catch (error) {
    console.error('Error initializing database:', error);
  }
};
