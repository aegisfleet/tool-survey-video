import {useEffect} from 'react';
import {continueRender, delayRender, staticFile} from 'remotion';

let loaded = false;

export const useLoadFonts = () => {
  useEffect(() => {
    if (loaded) return;
    const handle = delayRender('Loading M PLUS Rounded 1c fonts');
    const faces = [
      new FontFace('M PLUS Rounded 1c', `url(${staticFile('fonts/MPLUSRounded1c-Regular.ttf')})`, {
        weight: '400',
      }),
      new FontFace('M PLUS Rounded 1c', `url(${staticFile('fonts/MPLUSRounded1c-Bold.ttf')})`, {
        weight: '700',
      }),
      new FontFace(
        'M PLUS Rounded 1c',
        `url(${staticFile('fonts/MPLUSRounded1c-ExtraBold.ttf')})`,
        {
          weight: '800',
        },
      ),
    ];
    Promise.all(faces.map((f) => f.load()))
      .then((loadedFaces) => {
        for (const f of loadedFaces) {
          document.fonts.add(f);
        }
        loaded = true;
        continueRender(handle);
      })
      .catch(() => {
        loaded = true;
        continueRender(handle);
      });
  }, []);
};
