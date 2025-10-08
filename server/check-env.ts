import { loadDotenv } from '../load-env';

loadDotenv();

console.log('DATABASE_URL =', process.env.DATABASE_URL);
console.log('PGHOST =', process.env.PGHOST);
console.log('PORT =', process.env.PORT);
console.log('VITE_SUPABASE_URL =', process.env.VITE_SUPABASE_URL);
console.log('VITE_SUPABASE_ANON_KEY =', process.env.VITE_SUPABASE_ANON_KEY);
console.log('SUPABASE_SERVICE_ROLE_KEY =', process.env.SUPABASE_SERVICE_ROLE_KEY);
console.log('PGHOST=', process.env.PGHOST);
console.log('PGUSER=', process.env.PGUSER);
console.log('PGPASSWORD=', process.env.PGPASSWORD);
console.log('PGDATABASE=', process.env.PGDATABASE);
console.log('PORT=', process.env.PORT);
