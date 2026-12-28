// Faux site d'établissement pour les tests du diagnostic express (127.0.0.1:3201).
import { createServer } from "node:http";

const ACCUEIL = `<!doctype html>
<html>
<head><title>Accueil</title><link rel="alternate" type="application/rss+xml" href="/flux.xml">
<meta name="theme-color" content="#2e7d6b"><link rel="stylesheet" href="/style.css">
<link rel="apple-touch-icon" href="/logo.png"></head>
<body>
  <nav><a href="/presentation">Présentation</a> <a href="/absente">Filières</a></nav>
  <h1>Université d'exemple</h1>
  <p>Bienvenue sur le site officiel. Retrouvez ici les informations sur nos établissements, nos filières,
  les concours d'entrée et la vie du campus. Le site est mis à jour par le service de la communication.</p>
  <img src="/organigramme.png">
  <a href="#" class="icone-facebook" title="Facebook"></a>
  <footer>© 2026 Université d’exemple</footer>
</body>
</html>`;

const FLUX = `<?xml version="1.0"?><rss version="2.0"><channel><title>Actualités</title>
<item><title>Rentrée</title><pubDate>Mon, 10 Aug 2026 09:00:00 +0100</pubDate></item></channel></rss>`;

// Charte : la feuille déclare une police servie par le site ; le logo est un vrai PNG d'un pixel.
const STYLE = `@font-face{font-family:"Exemple Sans";src:url(/police.woff2) format("woff2")} body{font-family:"Exemple Sans",sans-serif}`;
const LOGO = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
const POLICE = Buffer.concat([Buffer.from("wOF2"), Buffer.alloc(60, 1)]);

const PRESENTATION = "<!doctype html><html lang=\"fr\"><head><title>Présentation</title></head><body><p>Présentation.</p></body></html>";

createServer((req, res) => {
  const chemin = (req.url ?? "/").split("?")[0];
  if (chemin === "/") return res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end(ACCUEIL);
  if (chemin === "/presentation") return res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end(PRESENTATION);
  if (chemin === "/flux.xml") return res.writeHead(200, { "Content-Type": "application/rss+xml" }).end(FLUX);
  if (chemin === "/style.css") return res.writeHead(200, { "Content-Type": "text/css" }).end(STYLE);
  if (chemin === "/logo.png") return res.writeHead(200, { "Content-Type": "image/png" }).end(LOGO);
  if (chemin === "/police.woff2") return res.writeHead(200, { "Content-Type": "font/woff2" }).end(POLICE);
  if (chemin === "/image") return res.writeHead(200, { "Content-Type": "image/png" }).end(Buffer.from([137, 80, 78, 71]));
  res.writeHead(404, { "Content-Type": "text/html" }).end("<h1>Introuvable</h1>");
}).listen(3201, "127.0.0.1");
