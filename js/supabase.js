// js/supabase.js  (CommonJS)
// Cliente de Supabase compartido — lo usan todos los archivos de /api/

const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  'https://qlhiuyprdxvioksbheqb.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFsaGl1eXByZHh2aW9rc2JoZXFiIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NzE0MTY1MSwiZXhwIjoyMDkyNzE3NjUxfQ.EJu9E-LkYrHMJ-ifoMRqTEDjv7BMmqaWceyOQOd-OuU'
);

module.exports = supabase;
