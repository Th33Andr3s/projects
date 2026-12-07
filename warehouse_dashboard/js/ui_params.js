// The parameters panel: a slider for each value of PARAMETERS, grouped by
// section. Each change is applied instantly in the simulation and the panel
// follows Config when the value changes elsewhere, for example with "Valores de
// fábrica" or when loading what was saved.

import { PARAMETER_GROUPS, PARAMETERS } from "./config.js";
import { format_parameter_value } from "./format.js";

export function build_params_panel(config, body) {
  const controls = new Map();

  PARAMETER_GROUPS.forEach((group) => {
    const section = document.createElement("section");
    section.className = "param_group";
    const title = document.createElement("h3");
    title.textContent = group.label;
    section.append(title);

    PARAMETERS.filter((parameter) => parameter.group === group.key).forEach(
      (parameter) => {
        const row = document.createElement("div");
        row.className = "param_row";
        const id = `param_${parameter.key}`;

        const label = document.createElement("label");
        label.htmlFor = id;
        label.textContent = parameter.label;
        const output = document.createElement("output");
        output.htmlFor = id;
        output.className = "param_value";
        label.append(output);

        const input = document.createElement("input");
        const is_open = parameter.input === "number";
        input.id = id;
        input.step = String(parameter.step);
        input.min = String(parameter.min);
        if (is_open) {
          // An open field: no cap. It is applied when typing ends (change or
          // Enter), not key by key
          input.type = "number";
          input.inputMode = "numeric";
          input.className = "number_input param_number";
        } else {
          input.type = "range";
          input.max = String(parameter.max);
          input.className = "param_slider";
        }

        const show = (value) => {
          input.value = String(value);
          const text = format_parameter_value(parameter, value);
          output.textContent = text;
          input.setAttribute("aria-valuetext", text);
        };
        show(config.get(parameter.key));

        input.addEventListener(is_open ? "change" : "input", () => {
          if (is_open && input.value.trim() === "") {
            show(config.get(parameter.key));
            return;
          }
          config.set(parameter.key, Number(input.value));
          // A value that is adjusted to the step or the range must show the one
          // that was set
          show(config.get(parameter.key));
        });

        row.append(label, input);
        if (parameter.hint) {
          row.append(
            Object.assign(document.createElement("p"), {
              className: "note",
              textContent: parameter.hint,
            }),
          );
        }
        section.append(row);
        controls.set(parameter.key, show);
      },
    );
    body.append(section);
  });

  // When a value changes without going through the slider (factory values,
  // loading what was saved), the slider reflects it
  config.subscribe((key, value) => {
    const show = controls.get(key);
    if (show) show(value);
  });
}
