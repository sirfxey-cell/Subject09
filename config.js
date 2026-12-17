// Multiplayer goes through the Subject 09 relay on Cloudflare. Players never connect to each other directly.
window.S09_RELAY_URL = 'wss://relay.subject09.app';
// Coin store: players pay with PayPal.Me and put their order code in the note; the owner gives it from ORDERS on the lobby computer.
window.S09_PAY = { paypalme: '' };
