#!/usr/bin/env node
import { Hono } from 'hono';
import { secureHeaders } from 'hono/secure-headers';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { createHonoProxyMiddleware } from 'http-proxy-middleware/hono';
import { startService } from 'kugoumusicapi';
import packageJson from './package.json' with { type: 'json' };

const { name, version } = packageJson;

const app = new Hono();

if(Number(process.env.set_server_header || 1) !== 0) app.use('*', async (ctx, next) => {
	ctx.header('Server', `${name}/${version}`);
	await next();
});
if(Number(process.env.set_secure_header || 1) !== 0) app.use('*', secureHeaders());

app.use('/*', serveStatic({ root: './dist' }));

app.use('/api/*', createHonoProxyMiddleware({
	target: 'http://127.0.0.1:6521',
	pathRewrite: path => path.replace(/^\/api/g, '')
}));

app.use('/*', async (ctx) => {
	ctx.status(403);
	return ctx.json({ status: 403, message: 'Forbidden' });
});

startService().then(() => {
	serve({ port: 8080, fetch: app.fetch }, () => {
		console.log(`(OwO) MoeKoe Music Docker running @ http://localhost:8080\n`);
	});
}).catch(e => { throw e; });

process.once('uncaughtException', e => {
	console.error('(XwX) OOPS, a fatal error occurred. process will be close\n', e);
	process.exit(1);
});

process.on('SIGINT', () => {
	console.log('(u.u) See you next time');
	process.exit(0);
});
