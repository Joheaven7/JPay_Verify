export interface ReceiptPdfData {
  orderReference: string;
  title: string;
  vendorName: string;
  vendorLocation: string;
  displayAmount: string;
  settlementAmount: string;
  verifiedTimeLine: string;
  paidAtFull: string;
  vendorWalletAddress: string;
  incomingPaymentId: string;
  paymentMode: string;
}

function pdfEscape(input: string): string {
  return input
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapLine(text: string, maxChars = 76): string[] {
  if (text.length <= maxChars) return [text];
  const lines: string[] = [];
  let rest = text;
  while (rest.length > maxChars) {
    lines.push(rest.slice(0, maxChars));
    rest = rest.slice(maxChars);
  }
  if (rest) lines.push(rest);
  return lines;
}

export function buildReceiptPdfBlob(data: ReceiptPdfData): Blob {
  const ops: string[] = [];

  // Header band
  ops.push('0.043 0.106 0.169 rg');
  ops.push('48 674 516 74 re f');

  ops.push('1 1 1 rg');
  ops.push('BT /F2 20 Tf 68 718 Td (JPay Verify — Verified Payment Receipt) Tj ET');
  ops.push('BT /F1 10 Tf 68 696 Td (Test-network prototype, test money only | Mode: ' + pdfEscape(data.paymentMode) + ') Tj ET');

  // Verification confirmation banner
  ops.push('0.914 0.953 0.933 rg');
  ops.push('48 614 516 44 re f');
  ops.push('0.039 0.353 0.286 rg');
  ops.push('BT /F2 12 Tf 64 638 Td (' + pdfEscape(data.verifiedTimeLine) + ') Tj ET');
  ops.push('BT /F1 9 Tf 64 624 Td (Recorded: ' + pdfEscape(data.paidAtFull) + ') Tj ET');

  // Details block
  let y = 574;
  const rows: Array<[string, string, boolean]> = [
    ['Order Reference', data.orderReference, true],
    ['Item / Order', data.title, false],
    ['Vendor', `${data.vendorName} (${data.vendorLocation})`, false],
    ['Campus Amount', data.displayAmount, true],
    ['Test Settlement', data.settlementAmount, false],
    ['Vendor Wallet Address', data.vendorWalletAddress, false],
    ['Incoming Payment Resource', data.incomingPaymentId, false],
  ];

  for (const [label, value, bold] of rows) {
    ops.push('0.337 0.408 0.463 rg');
    ops.push(`BT /F2 9 Tf 56 ${y} Td (${pdfEscape(label.toUpperCase())}) Tj ET`);
    y -= 16;
    ops.push('0.043 0.106 0.169 rg');
    const wrapped = wrapLine(value, 74);
    for (const part of wrapped) {
      ops.push(`BT ${bold ? '/F2 12' : '/F1 10'} Tf 56 ${y} Td (${pdfEscape(part)}) Tj ET`);
      y -= 14;
    }
    ops.push('0.863 0.902 0.878 RG 0.7 w');
    ops.push(`56 ${y + 4} m 556 ${y + 4} l S`);
    y -= 18;
  }

  // Footer
  ops.push('0.337 0.408 0.463 rg');
  ops.push('BT /F1 9 Tf 56 72 Td (An order becomes Paid only after the vendor wallet confirms the payment.) Tj ET');
  ops.push('BT /F1 9 Tf 56 58 Td (Jimma University Campus Payment Verification Prototype) Tj ET');

  const stream = ops.join('\n');
  const encoder = new TextEncoder();

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${encoder.encode(stream).byteLength} >>\nstream\n${stream}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
  ];

  const header = '%PDF-1.4\n';
  let body = header;
  const offsets: number[] = [0];

  for (const obj of objects) {
    offsets.push(encoder.encode(body).byteLength);
    body += obj;
  }

  const xrefOffset = encoder.encode(body).byteLength;
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }

  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  const pdfBytes = encoder.encode(body + xref + trailer);
  return new Blob([pdfBytes], { type: 'application/pdf' });
}
