// The bill as a PDF: a picture of the on-screen receipt on one long 80mm-wide page,
// so it looks exactly like the printed bill and any number of items fits.

const PAGE_W = 80;   // mm, thermal-roll width
const MARGIN = 4;    // mm white border

export async function billPdfFile(receiptEl, bill) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')]);
  const canvas = await html2canvas(receiptEl, { scale: 3, backgroundColor: '#ffffff', useCORS: true, logging: false });
  const imgW = PAGE_W - MARGIN * 2;
  const imgH = (canvas.height / canvas.width) * imgW;
  const pdf = new jsPDF({ unit: 'mm', format: [PAGE_W, imgH + MARGIN * 2], orientation: 'portrait', compress: true });
  pdf.addImage(canvas.toDataURL('image/png'), 'PNG', MARGIN, MARGIN, imgW, imgH);
  const name = `TheDivineCorner-${bill.billNumber}.pdf`;
  return new File([pdf.output('blob')], name, { type: 'application/pdf' });
}

export function downloadFile(file) {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
