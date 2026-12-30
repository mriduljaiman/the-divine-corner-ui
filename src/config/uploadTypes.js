// What a customer can upload for. `value` must match backend enums/PrintUploadType.java.
// Sizes are only choices shown to the customer – edit this list to match what the shop really prints.
export const UPLOAD_TYPES = [
  {
    value: 'PASSPORT_PHOTO', slug: 'passport-photo', label: 'Passport Size Photo', short: 'Passport size', tag: 'Forms, visa, school',
    about: 'A sheet of small photos, cut and ready for forms, ID cards and applications.',
    sizes: ['Passport 35 × 45 mm', 'Stamp size', 'Visa 2 × 2 inch'], qtyLabel: 'How many photos?', qty: 8,
    tips: ['Face straight, good light, no filter', 'Send the original photo, not a screenshot'],
    notePlaceholder: 'e.g. white background',
  },
  {
    value: 'MAGAZINE', slug: 'magazine', label: 'Customized Magazine', short: 'Magazine', tag: 'Birthday, anniversary',
    about: 'Your photos and story designed like a real magazine, with your own cover.',
    sizes: ['A4', 'A5'], qtyLabel: 'How many copies?', qty: 1,
    tips: ['Send your best photo first for the cover', 'Write names, dates and messages in the note'],
    notePlaceholder: 'e.g. Cover title "Our Story", names, date, message for each page',
  },
  {
    value: 'PHOTO_FRAME', slug: 'photo-frame', label: 'Photo Frame', short: 'Photo frame', tag: 'Wall and table',
    about: 'Your photo printed and fitted in a frame for the wall or a table.',
    sizes: ['4 × 6 inch', '5 × 7 inch', '6 × 8 inch', '8 × 10 inch', '8 × 12 inch', 'A4', '12 × 18 inch'], qtyLabel: 'How many frames?', qty: 1,
    tips: ['Bigger frames need bigger photos', 'Leave a little space around faces'],
    notePlaceholder: 'e.g. black frame, for the wall',
  },
  {
    value: 'POSTCARD', slug: 'postcards', label: 'Postcards', short: 'Postcards', tag: 'Front and back',
    about: 'Thick printed cards with your photo in front and your message at the back.',
    sizes: ['4 × 6 inch', 'A6', '5 × 7 inch'], qtyLabel: 'How many cards?', qty: 10,
    tips: ['One photo for each design', 'Write the message for the back in the note'],
    notePlaceholder: 'e.g. message for the back side',
  },
  {
    value: 'CHOCOLATE_WRAPPER', slug: 'chocolate-wrapper', label: 'Chocolate Wrapper', short: 'Chocolate wrapper', tag: 'Return gifts',
    about: 'A wrapper with your name, photo and date around a chocolate bar.',
    sizes: ['Small bar', 'Medium bar', 'Large bar'], qtyLabel: 'How many wrappers?', qty: 10,
    tips: ['Tell us the name, occasion and date', 'A photo with a plain background looks best'],
    notePlaceholder: 'e.g. "Aarav turns 1", 12 January, blue theme',
  },
  {
    value: 'NFC_STANDEE', slug: 'nfc-standee', label: 'NFC Standee', short: 'NFC standee', tag: 'For your shop counter',
    about: 'A counter stand: customers tap or scan to open your review page, Instagram or UPI.',
    sizes: ['A6 standee', 'A5 standee'], qtyLabel: 'How many standees?', qty: 1,
    tips: ['Upload your logo (PDF, PNG or design file)', 'Paste the link it should open in the note'],
    notePlaceholder: 'Paste your Google review, Instagram or website link here',
  },
  {
    value: 'BRAND_STICKER', slug: 'brand-stickers', label: 'Brand Stickers', short: 'Brand stickers', tag: 'Boxes, jars, bags',
    about: 'Logo stickers for your packets, boxes, jars and carry bags.',
    sizes: ['1.5 inch', '2 inch', '3 inch', '4 inch'], qtyLabel: 'How many stickers?', qty: 50,
    tips: ['PDF, AI, CDR or a large PNG gives the sharpest print', 'Tell us round, square or cut to shape'],
    notePlaceholder: 'e.g. round, glossy',
  },
  {
    value: 'NAME_STICKER', slug: 'name-stickers', label: 'Copy / Book Name Stickers', short: 'Name stickers', tag: 'School copies, books',
    about: 'Name labels for school copies and books, with a photo or cartoon theme.',
    sizes: ['Small label', 'Medium label', 'Large label'], qtyLabel: 'How many stickers?', qty: 24,
    tips: ['A photo of the child is optional', 'Check the spelling of the name and school'],
    notePlaceholder: 'Name, class, section, roll no., school, theme (e.g. space)',
  },
  {
    value: 'OTHER', slug: 'other', label: 'Something else', short: 'Something else', tag: 'Any photo, PDF or file',
    about: 'Documents, posters, invitations or anything else you want printed.',
    sizes: [], qtyLabel: 'How many copies?', qty: 1,
    tips: ['Tell us what to make and the size', 'Any photo, PDF, ZIP or design file works'],
    notePlaceholder: 'Tell us what you want us to make',
  },
];

export const NOT_SURE = 'Not sure, please suggest';
export const uploadType = (value) => UPLOAD_TYPES.find(t => t.value === value) || UPLOAD_TYPES[UPLOAD_TYPES.length - 1];
export const uploadTypeBySlug = (slug) => UPLOAD_TYPES.find(t => t.slug === slug) || null;

export const UPLOAD_STATUS = {
  NEW: { label: 'New', customer: 'Received', tone: 'pending' },
  IN_PROGRESS: { label: 'In progress', customer: 'Being made', tone: 'processing' },
  READY: { label: 'Ready', customer: 'Ready', tone: 'info' },
  DONE: { label: 'Done', customer: 'Completed', tone: 'success' },
  CANCELLED: { label: 'Cancelled', customer: 'Cancelled', tone: 'danger' },
};
