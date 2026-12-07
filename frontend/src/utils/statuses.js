/**
 * One place that knows what each repair status means to people.
 * tone: colour family used by badges.
 * stage: index in REPAIR_STAGES (null for statuses outside the main flow).
 */
export const REPAIR_STAGES = [
  { key: 'received', label: 'Received' },
  { key: 'diagnosis', label: 'Diagnosis' },
  { key: 'quote', label: 'Quote' },
  { key: 'repairing', label: 'Repairing' },
  { key: 'testing', label: 'Testing' },
  { key: 'ready_for_pickup', label: 'Ready' },
  { key: 'delivered', label: 'Delivered' },
]

export const STATUS_META = {
  received: { label: 'Received', tone: 'blue', stage: 0 },
  diagnosis: { label: 'In diagnosis', tone: 'blue', stage: 1 },
  awaiting_quote_approval: { label: 'Quote sent', tone: 'amber', stage: 2 },
  quotation_approved: { label: 'Quote approved', tone: 'accent', stage: 2 },
  quotation_rejected: { label: 'Quote declined', tone: 'danger', stage: 2 },
  repairing: { label: 'Repairing', tone: 'blue', stage: 3 },
  testing: { label: 'Testing', tone: 'blue', stage: 4 },
  ready_for_pickup: { label: 'Ready for pickup', tone: 'accent', stage: 5 },
  delivered: { label: 'Delivered', tone: 'neutral', stage: 6 },

  // Quotation decisions and AI states share the badge component.
  pending: { label: 'Pending', tone: 'amber', stage: null },
  approved: { label: 'Approved', tone: 'accent', stage: null },
  rejected: { label: 'Declined', tone: 'danger', stage: null },
  completed: { label: 'Completed', tone: 'accent', stage: null },
  failed: { label: 'Unavailable', tone: 'danger', stage: null },
}

/** What the customer should understand about the current status. */
export const CUSTOMER_STATUS_COPY = {
  received: 'We have your request and will start the diagnosis soon.',
  diagnosis: 'A technician is inspecting your device.',
  awaiting_quote_approval: 'Your quote is ready. Approve it so we can start the repair.',
  quotation_approved: 'Thanks for approving. Your repair is queued.',
  quotation_rejected: 'You declined the quote. The shop may send a revised one.',
  repairing: 'Your device is being repaired.',
  testing: 'Repair done. We are testing everything works.',
  ready_for_pickup: 'Your device is ready to collect.',
  delivered: 'Collected. Thanks for repairing with us.',
}

/** The single next step an admin can take for each status. */
export const NEXT_ADMIN_STATUS = {
  quotation_approved: { status: 'repairing', label: 'Start repair' },
  repairing: { status: 'testing', label: 'Move to testing' },
  testing: { status: 'ready_for_pickup', label: 'Mark ready for pickup' },
  ready_for_pickup: { status: 'delivered', label: 'Mark as collected' },
}

export const ADMIN_STATUS_FILTERS = [
  { value: '', label: 'All' },
  { value: 'received', label: 'New' },
  { value: 'diagnosis', label: 'Diagnosis' },
  { value: 'awaiting_quote_approval', label: 'Quote sent' },
  { value: 'quotation_approved', label: 'Approved' },
  { value: 'quotation_rejected', label: 'Declined' },
  { value: 'repairing', label: 'Repairing' },
  { value: 'testing', label: 'Testing' },
  { value: 'ready_for_pickup', label: 'Ready' },
  { value: 'delivered', label: 'Delivered' },
]

export function getStatusMeta(status) {
  const key = typeof status === 'string' ? status.trim().toLowerCase() : ''
  if (STATUS_META[key]) {
    return { key, ...STATUS_META[key] }
  }
  const label = key ? key.replaceAll('_', ' ') : 'Unknown'
  return {
    key,
    label: label.charAt(0).toUpperCase() + label.slice(1),
    tone: 'neutral',
    stage: null,
  }
}
