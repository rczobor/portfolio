import type { ReactNode } from 'react'

type Option = { id: string; label: string }

/**
 * A choice between a few things, as radio buttons drawn as one segmented control. The
 * choice lives in the form itself: the stylesheet reads it with `:has(#<name>-<id>:checked)`
 * and shows what belongs to it, so no script holds any state.
 */
export function Choice({ name, legend, options, chosen }: { name: string; legend: ReactNode; options: Option[]; chosen: string }) {
  return (
    <fieldset className="choice js-only">
      <legend>{legend}</legend>
      <div className="choice-options">
        {options.map((option) => (
          <span key={option.id}>
            <input type="radio" name={name} id={`${name}-${option.id}`} value={option.id} defaultChecked={option.id === chosen} />
            <label htmlFor={`${name}-${option.id}`}>{option.label}</label>
          </span>
        ))}
      </div>
    </fieldset>
  )
}
