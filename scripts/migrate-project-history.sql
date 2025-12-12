-- Migration: Add project_history table for audit trail
-- Run this SQL on each tenant database

-- Create project_history table
CREATE TABLE IF NOT EXISTS project_history (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    employee_id TEXT,
    action TEXT NOT NULL,
    field TEXT,
    old_value TEXT,
    new_value TEXT,
    reason TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    
    CONSTRAINT fk_project_history_project 
        FOREIGN KEY (project_id) 
        REFERENCES projects(id) 
        ON DELETE CASCADE,
    
    CONSTRAINT fk_project_history_employee 
        FOREIGN KEY (employee_id) 
        REFERENCES employees(id) 
        ON DELETE SET NULL
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_project_history_project_id ON project_history(project_id);
CREATE INDEX IF NOT EXISTS idx_project_history_employee_id ON project_history(employee_id);
CREATE INDEX IF NOT EXISTS idx_project_history_created_at ON project_history(created_at);

-- Add comment
COMMENT ON TABLE project_history IS 'Audit trail for project changes including status transitions';
COMMENT ON COLUMN project_history.action IS 'Action type: STATUS_CHANGED, PRIORITY_CHANGED, ARCHIVED, UNARCHIVED, UPDATED';
COMMENT ON COLUMN project_history.field IS 'Field that was changed (e.g., status, priority, budget)';
COMMENT ON COLUMN project_history.old_value IS 'Previous value before change';
COMMENT ON COLUMN project_history.new_value IS 'New value after change';
COMMENT ON COLUMN project_history.reason IS 'Optional reason provided by user for the change';
