# Catastrophe Zoo

Eight wordless toys, one or more for each of Thom's seven elementary catastrophes. Move the mouse; that is all.

    npm install
    npm run dev            # then open the address it prints
    npm test               # checks the toys against the known maths
    npm run test:browser   # Chromium and Firefox

| Toy | What you hold | What happens |
| --- | --- | --- |
| Fold | One of two rings with a soap film between them | Past 1.3255 radii the film has no shape to rest in. Pull back in time and you can still save it. |
| Cusp | The end of a rubber band on a wheel (Zeeman's machine) | Inside an unseen diamond the wheel has two resting places. Leave by the wrong side and it snaps over. |
| Cusp, at sea | A crate on a boat's pole | Too high and she capsizes. Upside down is stable too, so take the crate down past the keel to right her. |
| Swallowtail | The shape of a chute | Two pockets, one or none. Where you cross the edge decides whether the marble drops one step or all the way. |
| Butterfly | A cord to an iron ball between two magnets | High up there is a pocket with three resting places. |
| Elliptic umbilic | The tilt of a plate with a dimple | The tilts that keep the ball form a triangle with three cusps. |
| Hyperbolic umbilic | A drop of glass in sunlight | Height and squeeze fold the light into a star; at the red points in the graph its corners swap over. |
| Parabolic umbilic | A blob of glass being kneaded | All the others turn up in its light. |

Cream is what you hold, vermilion is what responds. Red specks mark where a resting place vanished, so by playing
you slowly draw the catastrophe set yourself. In the graphs, dots are states that exist but are unstable.

Esc or the grid button goes back to the menu; the arrow keys change toy. Everything is drawn with Canvas 2D, with no WebGL.

Each toy is one file in `src/toys/`, listed in `src/toys/index.ts`.

# Prompt

This is currently an empty folder. Could you help implement a kind of web game/toy that could demonstrate things from catastrophe theory?
I want to make several small demonstrations of different types of catastrophes.
These should be interactive toys - controlled maybe only by motion or position of the mouse.
Ideally no words (except maybe the main menu). These shouldn't be parables that require explanations or have some kind of lesson written in text; they should instead be physics-like demonstrations that could develop a physical, tactile intuition for things.
Maybe some kind of simple graph drawn on the side, if appropriate, to show position in a state space.
Ideally several different catastrophe types. I think fold and cusp are probably easy to demonstrate, but the other ones (swallowtail, butterfly, etc.) may be difficult.
We could make some 2D and some 3D, if that helps to demonstrate.

# Claude Opus 5.6 reply

I've built the zoo: eight toys covering all seven of Thom's elementary catastrophes, controlled only by mouse position. The build works, and all tests pass in both Chromium and Firefox.

To play it, run this and open the address it prints:

```
cd ~/catastrophe-zoo && npm run dev
```

| Toy                    | What you hold                               | What happens                                                                                                  |
| ---------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| **Fold**               | A ring lifting a soap film                  | Its neck narrows, then it collapses. If you pull back quickly enough, you can save it.                        |
| **Cusp**               | A rubber band on a wheel (Zeeman's machine) | The wheel snaps over when you leave a diamond you can't see.                                                  |
| **Cusp, at sea**       | A crate on a boat's pole                    | The boat capsizes if the crate is too high. It stays upside down until you take the crate down past the keel. |
| **Swallowtail**        | The shape of a marble chute                 | The marble drops one step or all the way, depending on where you cross the edge.                              |
| **Butterfly**          | A cord to an iron ball between two magnets  | There is a pocket where the ball has three places to rest.                                                    |
| **Elliptic umbilic**   | A dimpled plate you tilt (3D)               | The ball escapes down one of three valleys.                                                                   |
| **Hyperbolic umbilic** | A glass drop in sunlight (3D)               | The light folds up into a star.                                                                               |
| **Parabolic umbilic**  | A blob of glass you knead                   | The light it throws passes through all the other shapes.                                                      |

- **Real physics:** the jumps aren't scripted. The film, for example, bursts at the textbook separation because of simulated surface tension, and the tests check each toy against the known maths.
- **No words outside the menu:** what you hold is cream and what responds is red. In most of the toys, red specks mark where a resting place vanished, so you slowly draw the hidden shape yourself.
- **Side graphs:** each toy has one, usually a 3D folded sheet with your position on it.
- **Menu:** each tile is a small working toy that you can play by hovering over it.
- **Extras I added:** quiet snap and pop sounds with a mute button, and arrow keys and Esc for getting around.

The two light toys are the heaviest and ran at roughly 35 fps in Chromium here without a graphics card. They get grainier on slow machines to stay smooth. The stiffness and damping numbers are easy to change in each file in `src/toys/`.

