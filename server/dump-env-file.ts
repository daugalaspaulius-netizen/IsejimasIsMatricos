import fs from 'fs';
import path from 'path';
const p = path.resolve(process.cwd(), '.env');
try {
  const buf = fs.readFileSync(p);
  console.log('file path:', p);
  console.log('bytes length:', buf.length);
  console.log('raw string (JSON escaped):');
  console.log(JSON.stringify(buf.toString()));
} catch (err) {
  console.error('read error', err);
}
