import { setUpFilm } from './film/film.ts'
import { setUpThemeButton, setUpTopBar } from './theme.ts'

setUpThemeButton()
const film = document.querySelector<HTMLElement>('.film')
// Over the film the bar is bare; it gets its backing as the film's last frame starts to leave.
const filmOver = film && setUpFilm(film)
if (filmOver) setUpTopBar(filmOver)
