# Para Shophi — Una carta de amor

Una carta digital, íntima y cinematográfica. Portada con rosa, cinco capítulos,
cierre con una rosa roja que respira y un corazón dorado que late despacio.
Todo el contenido es local: no hay dependencias, ni CDN, ni build.

## Cómo verla

Abre `index.html` en el navegador. Para servirlo con un servidor local:

```bash
python -m http.server 8123
```

Y visita `http://localhost:8123/`.

## Estructura

```text
carta-shophi/
├─ index.html          Texto completo de la carta y estructura semántica
├─ css/styles.css      Sistema visual, portada, papel, ornamentos y animaciones
├─ js/main.js          Apertura, revelados, typewriter, navegación, pétalos, música
├─ js/score.js         Partitura ambiental generada con Web Audio
├─ tools/make-assets.py Recorte de rosas y textura de papel (Pillow + numpy)
└─ assets/             Fuentes, rosas, papel, ruido, esquinas, sello y favicon
```

## Editar la carta

Todo el texto vive en `index.html`:

- `#portada`: título, subtítulo, frase y botón «Abrir mi corazón».
- `#carta`: carta inicial y capítulos I–V (`#capitulo-1` … `#capitulo-5`,
  `#promesa`).
- `#cierre`: rosa animada, frase final, corazón y botón «Volver a leer mi carta».

Los títulos y capítulos también aparecen en la navegación lateral
(`.chapter-nav`). Si cambias un título, actualiza su etiqueta en ese bloque.

Para ajustar colores, tipografías y ritmo visual, edita las variables al inicio
de `css/styles.css`:

```css
--black: #090607;
--burgundy: #310d19;
--wine: #521c2a;
--gold: #b69a63;
--ivory: #e8dcc5;
```

## Música

`js/score.js` genera un ambiente romántico en tiempo real con Web Audio
(acordes, campanas y aire). Empieza silenciada: el botón **Música** de la
esquina superior derecha la activa y cambia a **Silencio**. El audio se pausa
cuando la pestaña queda oculta y se reanuda al volver.

## Accesibilidad y movimiento

- La portada bloquea el scroll y aísla el resto de la página (`inert`,
  `aria-hidden`) hasta que se abre la carta.
- Se puede abrir con teclado (Enter/Espacio) y el foco pasa a la carta.
- Con `prefers-reduced-motion: reduce` desaparecen pétalos, partículas y
  animaciones largas; el contenido se muestra de inmediato.
- El typewriter conserva el texto completo para lectores de pantalla mediante
  una copia `.sr-only`.
- Los tamaños y contrastes están pensados para leerse con calma; la prosa usa
  una medida máxima de 33em.

## Responsive

La portada, el papel y el cierre se adaptan a móvil, tablet, portátil y
pantallas grandes. En anchos menores de 1500 px la navegación lateral muestra
solo los círculos numerados y se oculta en móvil para no tapar el texto.

## Recursos

- Tipografías: **Cormorant Garamond** y **Cinzel** (SIL Open Font License),
  incluidas en `assets/fonts/`.
- Fotografías de rosas y textura de papel: recursos locales del proyecto.
- Recortes, máscaras y textura de papel generados con
  `tools/make-assets.py`:

  ```bash
  python -m pip install pillow numpy
  python tools/make-assets.py
  ```

## Publicar en GitHub Pages

Sube el contenido de `carta-shophi/` a la rama de Pages. El archivo `.nojekyll`
ya está incluido para que los recursos se sirvan tal cual.

---

Hecha con calma, para Shophi.
