import { execSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";

function safe<T>(fn:()=>T, name:string, errors:any[]): T|undefined {
  try { return fn(); } catch (e:any) { errors.push({ name, message: String((e as any)?.message ?? e) }); return undefined; }
}

(async () => {
  const errors:any[] = [];
  const cwd = process.cwd();
  const now = new Date().toISOString();

  const nodeVer = safe(()=>execSync("node -v",{encoding:"utf8"}).trim(),"node -v",errors);
  const npmVer  = safe(()=>execSync("npm -v",{encoding:"utf8"}).trim(),"npm -v",errors);
  const nodePath= safe(()=>execSync("where node",{encoding:"utf8"}).trim(),"where node",errors);
  const npmPath = safe(()=>execSync("where npm",{encoding:"utf8"}).trim(),"where npm",errors);
  const npxPath = safe(()=>execSync("where npx",{encoding:"utf8"}).trim(),"where npx",errors);

  const tmpDir = path.join(cwd, ".agent-tmp");
  safe(()=>{ if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir); },"mkdir .agent-tmp",errors);

  const helloFile = path.join(tmpDir, "hello.txt");
  const helloText = "Hello, world!";
  safe(()=>fs.writeFileSync(helloFile, helloText, "utf8"),"write hello.txt",errors);
  const helloRead = safe(()=>fs.readFileSync(helloFile, "utf8"),"read hello.txt",errors);
  const helloFileExists = fs.existsSync(helloFile);

  let clipboardOk=false;
  safe(()=>{
    execSync(`powershell -NoProfile -Command "Set-Clipboard -Value \\"${helloText}\\""`);
    const got = execSync(`powershell -NoProfile -Command "Get-Clipboard"`, {encoding:"utf8"}).trim();
    clipboardOk = (got === helloText);
  },"clipboard set/get",errors);

  const report = {
    time: now,
    cwd,
    node: nodeVer,
    npm: npmVer,
    paths: { node: nodePath, npm: npmPath, npx: npxPath },
    helloFileExists,
    helloContent: helloRead,
    clipboardOk,
    errors
  };

  safe(()=>fs.writeFileSync(path.join(tmpDir,"diag.json"), JSON.stringify(report,null,2), "utf8"),"write diag.json",errors);
  console.log("AGENT_REPORT=" + JSON.stringify(report));
})();
