"use client";

import { useState } from "react";
import { CircleCheck, Clipboard, Mail, Printer, Truck } from "lucide-react";

const steps = [
  {
    title: "Choose Invitation",
    icon: Mail,
    description:
      "Connect with our design team to discuss your wedding theme, color palette, and stationery needs. We'll guide you through our collections and customization options.",
  },
  {
    title: "Share Details",
    icon: Clipboard,
    description:
      "Share your names, wedding date, venue, and invitation wording with our team. We'll bring all your details together to personalize your chosen design.",
  },
  {
    title: "Approve Design",
    icon: CircleCheck,
    description:
      "Review your personalized invitation proof and check every detail, from the wording to the layout. Share any changes and approve the final design before printing begins.",
  },
  {
    title: "Printing Begins",
    icon: Printer,
    description:
      "Once you approve the design, we begin printing your invitations with carefully selected paper and finishes. Each invitation is checked and prepared for your celebration.",
  },
  {
    title: "Delivered",
    icon: Truck,
    description:
      "Your finished invitations are carefully packed and dispatched to your doorstep, ready to share with family and friends as you begin your wedding celebrations.",
  },
];

export default function InvitationSteps() {
  const [activeStep, setActiveStep] = useState(0);
  const selected = steps[activeStep];
  const SelectedIcon = selected.icon;

  return (
    <section
      aria-labelledby="invitation-steps-heading"
      data-no-text-motion
      className="bg-white px-4 pb-[26px] pt-2 text-[#171717] sm:px-8"
    >
      <div className="mx-auto max-w-[1600px]">
        <header className="text-center">
          <h2
            id="invitation-steps-heading"
            className="text-[26px] font-semibold leading-[1.35] tracking-[0.06em] sm:text-[32px] sm:leading-[44px]"
          >
            Your Invitation In Just Five Steps
          </h2>
          <p className="mt-3 text-sm leading-[22px] tracking-[0.04em]">
            From consultation to delivery, we craft your dream wedding
          </p>
        </header>

        <div
          role="group"
          aria-label="Invitation steps"
          className="mt-12 grid grid-cols-5 sm:mt-[74px]"
        >
          {steps.map(({ title, icon: Icon }, index) => (
            <button
              key={title}
              type="button"
              aria-label={`Step ${index + 1}: ${title}`}
              aria-pressed={activeStep === index}
              aria-controls="invitation-step-details"
              onClick={() => setActiveStep(index)}
              className="group flex min-w-0 flex-col items-center rounded-lg px-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#963b3e]"
            >
              <span className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#a4383b] text-[#9b393c] motion-safe:transition-colors group-hover:bg-[#fcf7f2] min-[400px]:h-14 min-[400px]:w-14 sm:h-[84px] sm:w-[84px] lg:h-[100px] lg:w-[100px]">
                <Icon
                  aria-hidden="true"
                  className="h-6 w-6 sm:h-[34px] sm:w-[34px]"
                  strokeWidth={1.7}
                />
                <span
                  aria-hidden="true"
                  className="absolute -right-1 -top-2 flex h-5 w-5 items-center justify-center rounded-full bg-[#91383b] text-xs font-semibold leading-none text-white sm:-right-2 sm:h-7 sm:w-7 sm:text-sm"
                >
                  {index + 1}
                </span>
              </span>
              <span className="mt-4 text-[11px] font-medium leading-[18px] tracking-[0.025em] min-[400px]:text-xs sm:text-base sm:leading-6 sm:tracking-[0.05em]">
                {title}
              </span>
            </button>
          ))}
        </div>

        <div
          role="group"
          aria-label="Select invitation step"
          className="mt-7 flex justify-center sm:mt-8"
        >
          {steps.map(({ title }, index) => (
            <button
              key={title}
              type="button"
              aria-label={`Show step ${index + 1}: ${title}`}
              aria-pressed={activeStep === index}
              aria-controls="invitation-step-details"
              onClick={() => setActiveStep(index)}
              className="flex h-10 w-9 items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#963b3e] sm:w-5"
            >
              <span
                aria-hidden="true"
                className={`h-2.5 w-2.5 rounded-full ${
                  activeStep === index
                    ? "bg-[#963b3e] ring-2 ring-[#8cb0fc] ring-offset-[3px]"
                    : "bg-[#e9d8c3]"
                }`}
              />
            </button>
          ))}
        </div>

        <div
          id="invitation-step-details"
          role="region"
          aria-labelledby="invitation-step-title"
          aria-live="polite"
          aria-atomic="true"
          className="mt-[15px] flex items-start gap-4 rounded-lg border border-[#ecd5bd] bg-[#fcf8f4] px-5 py-6 sm:gap-6 sm:px-[26px]"
        >
          <SelectedIcon
            aria-hidden="true"
            className="mt-0.5 h-8 w-8 shrink-0 text-[#9b393c]"
            strokeWidth={1.7}
          />
          <div className="min-w-0">
            <h3
              id="invitation-step-title"
              className="text-lg font-semibold leading-7 tracking-[0.05em]"
            >
              {selected.title}
            </h3>
            <p className="mt-1.5 text-sm leading-[22px] tracking-[0.075em] text-[#48454b]">
              {selected.description}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
