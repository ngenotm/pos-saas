-- Add PosDeviceInstruction table to tenant schema

CREATE TABLE IF NOT EXISTS "pos_device_instructions" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "deviceId" TEXT NOT NULL,
    "instructionType" TEXT NOT NULL,
    "priority" TEXT NOT NULL DEFAULT 'NORMAL',
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "payload" JSONB,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acknowledgedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "failedAt" TIMESTAMP(3),
    "result" JSONB,
    "errorMessage" TEXT,
    "expiresAt" TIMESTAMP(3),
    
    CONSTRAINT "pos_device_instructions_deviceId_fkey" FOREIGN KEY ("deviceId") 
        REFERENCES "pos_devices"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS "pos_device_instructions_deviceId_status_idx" 
    ON "pos_device_instructions"("deviceId", "status");

CREATE INDEX IF NOT EXISTS "pos_device_instructions_deviceId_createdAt_idx" 
    ON "pos_device_instructions"("deviceId", "createdAt");

CREATE INDEX IF NOT EXISTS "pos_device_instructions_status_expiresAt_idx" 
    ON "pos_device_instructions"("status", "expiresAt");

-- Add comment
COMMENT ON TABLE "pos_device_instructions" IS 'Remote instructions/commands sent to POS devices';
