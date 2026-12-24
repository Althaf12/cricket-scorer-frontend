import { Alert, Box, Button, MenuItem, TextField } from '@mui/material'
import { useState, type FormEvent } from 'react'
import { problemText, Sheet } from './ui'

export interface Field<T> {
  key: keyof T & string
  label: string
  type?: 'text' | 'multiline' | 'date' | 'url' | 'number'
  options?: Record<string, string>
  required?: boolean
  max?: number
  help?: string
  /** Half the width on larger screens. */
  half?: boolean
  latest?: string
}

interface FormProps<T> {
  fields: Field<T>[]
  initial: T
  saveLabel?: string
  /** Rejecting shows the reason and keeps the form open. */
  onSave: (value: T) => Promise<unknown>
  onClose: () => void
}

/** A form for one record. Empty fields are sent as null. */
export function FormSheet<T extends object>({ open, title, ...form }: FormProps<T> & { open: boolean; title: string }) {
  return (
    <Sheet open={open} onClose={form.onClose} title={title}>
      <Form {...form} />
    </Sheet>
  )
}

function Form<T extends object>({ fields, initial, saveLabel = 'Save', onSave, onClose }: FormProps<T>) {
  const [value, setValue] = useState(initial)
  const [saving, setSaving] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setProblem(null)
    const cleaned = Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, typeof v === 'string' ? v.trim() || null : v]),
    ) as T
    try {
      await onSave(cleaned)
      onClose()
    } catch (err) {
      setProblem(problemText(err))
      setSaving(false)
    }
  }

  return (
    <Box component="form" onSubmit={submit} sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
      {fields.map((f) => (
        <TextField
          key={f.key}
          label={f.label}
          required={f.required}
          helperText={f.help}
          select={!!f.options}
          type={f.type === 'multiline' || f.options ? undefined : f.type}
          multiline={f.type === 'multiline'}
          minRows={f.type === 'multiline' ? 2 : undefined}
          value={(value[f.key] as string | number | null) ?? ''}
          onChange={(e) => setValue({ ...value, [f.key]: f.type === 'number' ? Number(e.target.value) : e.target.value })}
          sx={{ gridColumn: f.half ? { xs: '1 / -1', sm: 'auto' } : '1 / -1' }}
          slotProps={{
            inputLabel: f.type === 'date' ? { shrink: true } : undefined,
            htmlInput: {
              maxLength: f.max,
              min: f.type === 'number' ? 0 : undefined,
              max: f.type === 'number' ? 20 : f.latest,
              pattern: f.type === 'url' ? 'https?://.+' : undefined,
            },
          }}
        >
          {f.options && [
            !f.required && <MenuItem key="" value=""><em>Not set</em></MenuItem>,
            ...Object.entries(f.options).map(([k, label]) => <MenuItem key={k} value={k}>{label}</MenuItem>),
          ]}
        </TextField>
      ))}
      {/* Beside the button that was pressed: the top of a long form is out of sight on a phone */}
      {problem && <Alert severity="error" sx={{ gridColumn: '1 / -1' }}>{problem}</Alert>}
      <Box sx={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end', gap: 1, pt: 0.5, pb: 1 }}>
        <Button onClick={onClose} color="inherit">Cancel</Button>
        <Button type="submit" variant="contained" loading={saving}>{saveLabel}</Button>
      </Box>
    </Box>
  )
}
