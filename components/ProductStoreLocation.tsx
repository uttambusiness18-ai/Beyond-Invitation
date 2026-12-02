import Image from "next/image";
import { ChevronUp, MapPin, Navigation, Phone } from "lucide-react";
import {
  BUSINESS_ADDRESS,
  BUSINESS_ADDRESS_TEXT,
  BUSINESS_IMAGE,
  BUSINESS_NAME,
  CONTACT,
  LEGAL_COMPANY_NAME,
} from "@/lib/site-config";
import styles from "./ProductStoreLocation.module.css";

const mapQuery = encodeURIComponent(
  `${LEGAL_COMPANY_NAME}, ${BUSINESS_ADDRESS_TEXT}`,
);
const mapUrl = `https://www.google.com/maps?q=${mapQuery}&z=15&output=embed`;
const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${mapQuery}`;

export default function ProductStoreLocation() {
  return (
    <section className={styles.section} aria-labelledby="store-locations-title">
      <div className={styles.card}>
        <h2 id="store-locations-title" className={styles.title}>
          Store Location
        </h2>

        <div className={styles.layout}>
          <div className={styles.sidebar}>
            <div className={styles.storeContent}>
              <details className={styles.store} open>

                <div className={styles.storeDetails}>
                  <p className={styles.storeName}>{BUSINESS_NAME}</p>
                  <a
                    className={styles.contact}
                    href={CONTACT.googleMaps}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MapPin size={17} aria-hidden="true" />
                    <address>
                      {BUSINESS_ADDRESS.streetAddress},<br />
                      {BUSINESS_ADDRESS.addressLocality},{" "}
                      {BUSINESS_ADDRESS.addressRegion}{" "}
                      {BUSINESS_ADDRESS.postalCode}, India
                    </address>
                  </a>
                  <a
                    className={styles.contact}
                    href={`tel:+${CONTACT.whatsappNumber}`}
                  >
                    <Phone size={16} aria-hidden="true" />
                    <span>{CONTACT.displayPhone}</span>
                  </a>

                  <a
                    className={styles.photoLink}
                    href="/visit-us"
                    aria-label={`Explore the ${BUSINESS_NAME} showroom`}
                  >
                    <Image
                      src={BUSINESS_IMAGE}
                      alt={`${BUSINESS_NAME} storefront in ${BUSINESS_ADDRESS.addressLocality}`}
                      width={420}
                      height={315}
                      sizes="(max-width: 767px) 100vw, 240px"
                      className={styles.photo}
                    />
                  </a>
                </div>
              </details>
            </div>
          </div>

          <div className={styles.map}>
            <iframe
              title={`${BUSINESS_NAME} shop location on Google Maps`}
              src={mapUrl}
              width="100%"
              height="480"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
            />
            <a
              className={styles.directions}
              href={directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Navigation size={17} aria-hidden="true" />
              Get directions to our store
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
