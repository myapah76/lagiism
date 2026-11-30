export function getOrderStatusBadgeClass(status: string): string {
  switch (status.trim().toUpperCase()) {
    case 'PENDING':
      return 'bg-amber-100 text-amber-800 border-amber-600';
    case 'CONFIRMED':
      return 'bg-blue-100 text-blue-800 border-blue-600';
    case 'SHIPPING':
      return 'bg-violet-100 text-violet-800 border-violet-600';
    case 'DELIVERED':
      return 'bg-green-100 text-green-800 border-green-600';
    case 'CANCELLED':
      return 'bg-red-100 text-red-800 border-red-600';
    default:
      return 'bg-[#EAE8E1] text-[#111111] border-[#111111]';
  }
}

export function getOrderStatusCardClass(status: string): string {
  switch (status.trim().toUpperCase()) {
    case 'PENDING':
      return 'border-amber-500/60 bg-amber-50/50';
    case 'CONFIRMED':
      return 'border-blue-500/60 bg-blue-50/50';
    case 'SHIPPING':
      return 'border-violet-500/60 bg-violet-50/50';
    case 'DELIVERED':
      return 'border-green-600/60 bg-green-50/50';
    case 'CANCELLED':
      return 'border-red-600/60 bg-red-50/50';
    default:
      return 'border-[#D4D2CA] bg-[#FAFAFA]';
  }
}

export function getOrderStatusActionButtonClass(status: string): string {
  switch (status.trim().toUpperCase()) {
    case 'PENDING':
      return 'border-amber-600 bg-amber-50 text-amber-800 hover:bg-amber-600 hover:text-white';
    case 'CONFIRMED':
      return 'border-blue-600 bg-blue-50 text-blue-800 hover:bg-blue-600 hover:text-white';
    case 'SHIPPING':
      return 'border-violet-600 bg-violet-50 text-violet-800 hover:bg-violet-600 hover:text-white';
    case 'DELIVERED':
      return 'border-green-600 bg-green-50 text-green-800 hover:bg-green-600 hover:text-white';
    case 'CANCELLED':
      return 'border-red-600 bg-red-50 text-red-800 hover:bg-red-600 hover:text-white';
    default:
      return 'border-black bg-white text-black hover:bg-black hover:text-white';
  }
}
