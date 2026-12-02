import Image from "next/image";

// Local SVG sources and licenses are preserved in public/payments/LICENSES.txt.
const paymentMethods = [
  { name: "Mastercard", image: "/payments/mastercard.svg" },
  { name: "Razorpay", image: "/payments/razorpay.svg" },
  { name: "RuPay", image: "/payments/rupay.svg" },
  { name: "Visa", image: "/payments/visa.svg" },
];

export default function FooterPaymentMethods() {
  return (
    <ul aria-label="Payment methods" className="flex flex-wrap items-center gap-2.5">
      {paymentMethods.map(({ name, image }) => (
        <li key={name}>
          <Image
            src={image}
            alt={name}
            width={38}
            height={24}
            loading="lazy"
            className="h-6 w-[38px]"
          />
        </li>
      ))}
    </ul>
  );
}
