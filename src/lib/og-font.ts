// Fonte do Google para as imagens de compartilhamento (opengraph-image), baixada no build.
//
// O build depende dessa rede: se o Google Fonts responder mal uma vez (erro temporário, limite de
// requisições), a imagem não é gerada e o build inteiro falha. Por isso há novas tentativas, e o
// erro final diz o motivo.

const ATTEMPTS = 3;

async function fetchOk(url: string): Promise<Response> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status} em ${url.slice(0, 80)}`);
  return response;
}

async function loadOnce(font: string, weight: number, text: string): Promise<ArrayBuffer> {
  // Com `text=`, o Google devolve só os caracteres usados, em TrueType (formato que o ImageResponse lê).
  const url = `https://fonts.googleapis.com/css2?family=${font}:wght@${weight}&text=${encodeURIComponent(text)}`;
  const css = await (await fetchOk(url)).text();
  const match = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/);
  if (!match) throw new Error(`CSS sem fonte TrueType/OpenType: ${css.slice(0, 120)}`);
  return (await fetchOk(match[1])).arrayBuffer();
}

export async function loadGoogleFont(font: string, weight: number, text: string): Promise<ArrayBuffer> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    try {
      return await loadOnce(font, weight, text);
    } catch (error) {
      lastError = error;
      if (attempt < ATTEMPTS) await new Promise((resolve) => setTimeout(resolve, attempt * 1000));
    }
  }
  throw new Error(`Failed to load font: ${font} (${ATTEMPTS} tentativas). Último erro: ${String(lastError)}`);
}
