export const BUSINESS_WHATSAPP = "917416750834";

interface OrderItem {
  name: string;
  quantity: number;
  price: number;
  selectedUnit?: string;
}

export const formatOrderWhatsAppMessage = (
  orderId: string, 
  customerData: any, 
  items: OrderItem[], 
  subtotal: number, 
  deliveryCharge: number,
  paymentMethod: string, 
  isSubscription: boolean = false
) => {
  const title = isSubscription ? "*NEW SUBSCRIPTION PLACED!* 🥛" : "*NEW ORDER PLACED!* 🛍️";
  const totalAmount = subtotal + deliveryCharge;
  
  const itemDetails = items.map(item => `- ${item.name} (${item.selectedUnit || ""}) x ${item.quantity} = ₹${Math.floor(item.price * item.quantity)}`).join('\n');
  
  const paymentText = paymentMethod.toLowerCase() === "cod" || paymentMethod === "Cash on Delivery"
    ? `*Total Amount:* ₹${Math.floor(subtotal)} + ₹${Math.floor(deliveryCharge)} (Delivery) = ₹${Math.floor(totalAmount)}\n*Payment Method:* Cash on Delivery (TO PAY)`
    : `*Paid Amount:* ₹${Math.floor(totalAmount)}\n*Payment Method:* Paid Online (Prepaid)`;

  const communityLine = customerData.meatCommunity
    ? `\n*Fresh Meat Community:* ${customerData.meatCommunity}`
    : '';
  const meatDateLine = customerData.meatDeliveryDate
    ? `\n*Meat Delivery Date:* ${customerData.meatDeliveryDate}`
    : '';
  const blockFlatParts = [customerData.block, customerData.flatNumber].filter(Boolean);
  const blockFlatLine = blockFlatParts.length > 0 ? `\n- Block / Flat: ${blockFlatParts.join(", ")}` : '';
  const noteLine = customerData.packingNote ? `\n*Packing Note:* ${customerData.packingNote}` : '';

  return `${title}\n\n*Order/Sub ID:* #${orderId}\n\n*Customer Details:*\n- Name: ${customerData.name}\n- Phone: ${customerData.phone}\n- Email: ${customerData.email || 'Not provided'}${communityLine}${meatDateLine}${blockFlatLine}\n\n*Delivery Address:*\n${customerData.address}${noteLine}\n\n*Location:* ${customerData.location || 'Not provided'}\n\n*Items:*\n${itemDetails}\n\n${paymentText}\n\nThank you for shopping with MADUR.IN!`;
};

export const buildWhatsAppUrl = (message: string) => {
  return `https://wa.me/${BUSINESS_WHATSAPP}?text=${encodeURIComponent(message)}`;
};

export const sendWhatsAppNotification = (
  message: string,
  sameTab: boolean = false
) => {
  const url = buildWhatsAppUrl(message);
  if (typeof window === "undefined") return;
  if (sameTab) {
    window.location.assign(url);
    return;
  }
  const popup = window.open(url, "_blank");
  if (popup) {
    try {
      popup.opener = null;
    } catch {
      // ignore cross-origin restrictions
    }
  } else {
    window.location.assign(url);
  }
};
