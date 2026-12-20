// A local stand-in for the Firebase Realtime Database, for the live-sharing checks: the
// firebase-server package speaks the same protocol as the real database (listens, writes,
// transactions) and enforces database.rules.json. Usage: node db-server.cjs PORT
const FirebaseServer = require('./server/node_modules/firebase-server');
const fs = require('fs'), path = require('path');
const port = +process.argv[2] || 5055;
const server = new FirebaseServer({ port, address: '127.0.0.1' }, 'localhost');
server.setRules(JSON.parse(fs.readFileSync(path.join(__dirname, '../../database.rules.json'), 'utf8')));
console.log('database stand-in on', port);
