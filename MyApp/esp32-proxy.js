const http = require('http');
const https = require('https');

const ESP32_IP = '10.222.58.178';
const ESP32_PORT = 80;
const PROXY_PORT = 8080;

const server = http.createServer((req, res) => {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] ${req.method} ${req.url}`);
  console.log(`   Headers:`, JSON.stringify(req.headers, null, 2));

  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }

  // ESP32'ye isteği yönlendir
  const options = {
    hostname: ESP32_IP,
    port: ESP32_PORT,
    path: req.url,
    method: req.method,
    headers: req.headers
  };

  const proxyReq = http.request(options, (proxyRes) => {
    res.writeHead(proxyRes.statusCode, proxyRes.headers);
    proxyRes.pipe(res);
  });

  proxyReq.on('error', (err) => {
    console.error('Proxy hatası:', err);
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: false, error: 'ESP32 bağlantı hatası' }));
  });

  req.pipe(proxyReq);
});

server.listen(PROXY_PORT, '0.0.0.0', () => {
  console.log(`✅ Proxy server çalışıyor: http://localhost:${PROXY_PORT}`);
  console.log(`📡 ESP32 IP: ${ESP32_IP}:${ESP32_PORT}`);
  console.log(`\n🎯 React Native'de şu IP'yi kullan: 10.0.2.2:${PROXY_PORT}`);
});

