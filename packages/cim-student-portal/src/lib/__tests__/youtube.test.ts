import { describe, expect, it } from 'vitest';
import { extractYoutubeId } from 'cim-atoms';

describe('extractYoutubeId', () => {
  const id = 'jNQXAC9IVRw';

  it.each([
    ['a bare id', id],
    ['a watch link', `https://www.youtube.com/watch?v=${id}`],
    ['a watch link with extra params', `https://www.youtube.com/watch?v=${id}&t=42s&list=abc`],
    ['a short link', `https://youtu.be/${id}`],
    ['a short link with a timestamp', `https://youtu.be/${id}?t=10`],
    ['an embed link', `https://www.youtube.com/embed/${id}`],
    ['a privacy-enhanced embed link', `https://www.youtube-nocookie.com/embed/${id}`],
    ['a shorts link', `https://www.youtube.com/shorts/${id}`],
    ['a mobile link', `https://m.youtube.com/watch?v=${id}`],
    ['a link without the scheme', `youtube.com/watch?v=${id}`],
    ['a link with surrounding spaces', `  https://youtu.be/${id}  `],
  ])('reads the id from %s', (_name, input) => {
    expect(extractYoutubeId(input)).toBe(id);
  });

  it.each([
    ['an empty string', ''],
    ['plain text', 'not a video'],
    ['another site', 'https://vimeo.com/123456789'],
    ['a channel page', 'https://www.youtube.com/@somechannel'],
    ['an id that is too short', 'abc123'],
    ['a watch link with a bad id', 'https://www.youtube.com/watch?v=short'],
  ])('rejects %s', (_name, input) => {
    expect(extractYoutubeId(input)).toBeNull();
  });
});
