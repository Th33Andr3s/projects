// Regression test of E-009 (D-11): the length slider must be a touch target of
// at least 44 px (GUIA_PROYECTOS.md D.3 and W-24). It was 32 px tall at every
// screen size. The sizes are the ones of the E-009 report; the expected height
// is written here, not imported from the style sheet, so changing the style
// cannot change the test with it.
import { assert_true, test } from "./test_runner.js";
import { with_page } from "./page_driver.js";

const MIN_TARGET_PX = 44;
const SCREEN_WIDTHS_PX = [320, 360, 390, 768, 1440];
const TEXT_SCALES_PERCENT = [100, 200];

for (const width of SCREEN_WIDTHS_PX) {
  for (const scale of TEXT_SCALES_PERCENT) {
    test(`el deslizador de longitud mide al menos 44 px de alto con ${width} px de ancho y texto al ${scale} %`, () =>
      with_page(
        (page) => {
          page.set_text_scale(scale);
          const { height, width: slider_width } = page.box("length_slider");
          assert_true(
            height >= MIN_TARGET_PX,
            `the slider is ${height} px tall, the minimum is ${MIN_TARGET_PX}`,
          );
          assert_true(slider_width > 0, "the slider has no width");
        },
        {},
        width,
      ));
  }
}
