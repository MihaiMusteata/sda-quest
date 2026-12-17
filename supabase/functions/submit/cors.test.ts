Deno.test('ALLOWED_ORIGINS wildcards', async () => {
  Deno.env.set('ALLOWED_ORIGINS', 'https://sda-quest.pages.dev, https://*.sda-quest.pages.dev');
  const { originAllowed } = await import('../_shared/cors.ts');
  const ok = (o: string | null, want: boolean) => {
    if (originAllowed(o) !== want) throw new Error(`${o} should be ${want}`);
  };
  ok('https://sda-quest.pages.dev', true);
  ok('https://abc123.sda-quest.pages.dev', true);
  ok('https://evil.com', false);
  ok('https://sda-quest.pages.dev.evil.com', false);
  ok('https://a.b.sda-quest.pages.dev', false);
  ok(null, false);
});
