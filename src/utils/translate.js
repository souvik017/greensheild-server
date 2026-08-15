const https = require('https');

function translateText(text, targetLang) {
  return new Promise((resolve) => {
    if (!text || typeof text !== 'string' || !text.trim()) {
      resolve('');
      return;
    }

    const url =
      'https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=' +
      encodeURIComponent(targetLang) +
      '&dt=t&q=' +
      encodeURIComponent(text);

    https
      .get(url, (res) => {
        let raw = '';
        res.on('data', (chunk) => {
          raw += chunk;
        });
        res.on('end', () => {
          try {
            const data = JSON.parse(raw);
            const parts = (data[0] || [])
              .filter((item) => item && Array.isArray(item) && item[0])
              .map((item) => item[0]);
            resolve(parts.join(''));
          } catch {
            resolve(text);
          }
        });
      })
      .on('error', () => resolve(text));
  });
}

function slugify(input) {
  return String(input || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

module.exports = { translateText, slugify };
