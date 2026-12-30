// The component styles are shared with the isolated print-preview document.
import componentStyles from './dtrTemplateTwo.css?raw'

export const templateTwoPrintStyles = (count) => `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: Arial, sans-serif; background: white; color: black; }
  @page { size: A4 ${count === 1 ? 'portrait' : 'landscape'}; margin: 5mm; }
  .page-wrapper {
    display: flex;
    align-items: flex-start;
    width: ${count === 1 ? 200 : 287}mm;
    gap: 3mm;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .page-wrapper + .page-wrapper { break-before: page; page-break-before: always; }
  .form-copy { flex: 0 0 ${count === 1 ? 200 : 142}mm; break-inside: avoid; }
  ${componentStyles}
`
