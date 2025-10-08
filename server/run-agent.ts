import agent from './agent';

(async () => {
  try {
    const out = await agent.execute('copy Hello, world!');
    // eslint-disable-next-line no-console
    console.log(JSON.stringify(out, null, 2));
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('run-agent error:', err);
    process.exit(1);
  }
})();
