const { spawn } = require('child_process');
const path = require('path');

const root = path.resolve(__dirname, '..');

function launch(name, cmd, args, cwd) {
  const child = spawn(cmd, args, {
    cwd,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  child.on('exit', (code) => {
    console.log(`[${name}] exited with code ${code}`);
  });
  return child;
}

console.log('Starting FOUNDIT! (API server + Python AI service + Vite React app)...');

const procs = [
  launch('AI-SERVICE', 'python', ['ai-service/app.py'], root),
  launch('SERVER', 'npm', ['--prefix', 'server', 'start'], root),
  launch('CLIENT', 'npm', ['--prefix', 'client', 'run', 'dev'], root),
];

process.on('SIGINT', () => {
  procs.forEach((p) => p.kill());
  process.exit(0);
});
