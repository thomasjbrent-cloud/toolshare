import { createClient } from '@supabase/supabase-js';

// IMPORTANT:
// Your URL and KEY must be inside quotes like this: 'value'

const SUPABASE_URL = 'https://vgxxosylamjtcijkqmxm.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZneHhvc3lsYW1qdGNpamtxbXhtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQwMDE3NTksImV4cCI6MjA3OTU3Nzc1OX0.E7BkA37J5AM-a_qn1Oq_CjNggYJFodjP7Ui7_bfh9jY';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);