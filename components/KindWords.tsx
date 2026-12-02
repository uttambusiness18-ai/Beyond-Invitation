import { Star } from "lucide-react";

const reviews = [
  {
    name: "Rebecca & Joseph, Bangalore",
    text: "Our wedding invitation cards turned out beautiful and elegant. The quality of paper and print was really good, and everything was delivered on time. We are happy we chose Beyond Invitation for such an important part of our wedding.",
  },
  {
    name: "Ritika & Arjun, Kolkata",
    text: "The designs were premium, the finishing was neat, and the team helped us select the perfect card within our budget. Our family loved the invitations.",
  },
  {
    name: "Ayesha & Imran, Hyderabad",
    text: "Very professional service and beautiful card collections. From selection to delivery, the whole experience was smooth and reliable.",
  },
];

export default function KindWords() {
  return (
    <section
      aria-labelledby="customer-reviews-heading"
      data-no-text-motion
      className="bg-white px-5 pb-[60px] pt-5 text-[#111111] sm:px-8"
    >
      <div className="mx-auto max-w-[1600px]">
        <h2
          id="customer-reviews-heading"
          className="text-center text-[28px] font-medium leading-[1.3] tracking-[0.05em] sm:text-[38px] sm:leading-[48px]"
        >
          What our customers say
        </h2>

        <div className="mt-11 grid grid-cols-1 gap-x-8 gap-y-12 text-center md:mt-16 md:grid-cols-3">
          {reviews.map((review) => (
            <figure
              key={review.name}
              className="flex min-w-0 flex-col items-center"
            >
              <div
                role="img"
                aria-label="5 out of 5 stars"
                className="flex h-6 items-center justify-center gap-1 text-[#ffb000]"
              >
                {Array.from({ length: 5 }, (_, index) => (
                  <Star
                    key={index}
                    size={20}
                    fill="currentColor"
                    strokeWidth={0}
                    aria-hidden="true"
                  />
                ))}
              </div>
              <blockquote className="mt-4 max-w-[460px] text-base font-medium leading-[26px] tracking-[0.06em]">
                <p>{review.text}</p>
              </blockquote>
              <figcaption className="mt-auto pt-6 text-sm leading-[22px] tracking-[0.06em] text-[#aaa6ad]">
                {review.name}
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
