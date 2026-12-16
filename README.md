# Portfolio

Personal site of Nathan Chen. A Rubik's cube in the middle of the page solves itself as you scroll, and each face is a picture for one project.

Plain HTML, CSS and JavaScript with no build step. To run it locally:

    python3 -m http.server

Then open http://localhost:8000.

- `js/main.js`: scroll timeline and the 5.56 second solve
- `js/cube.js`: the cube, its moves and rendering (three.js, in `js/vendor`)
- `js/faces.js`: the six pictures, drawn on canvas
- `css/site.css`: layout. `--lock` sets how long each section holds
