import { DateTimePicker } from "@/components/shared/inputs/DateTimePicker";
import { Medan } from "@/components/shared/Medan";
import { BagianMedan } from "./BagianMedan";

export function MedanWaktu({ awalan, medan = "waktu", label, nilai, onUbah, galat, ket }: {
  awalan: string;
  medan?: string;
  label: string;
  nilai: string;
  onUbah: (nilai: string) => void;
  galat?: string;
  ket?: string;
}) {
  return (
    <BagianMedan awalan={awalan} medan={medan}>
      <Medan id={`${awalan}-${medan}`} label={label} galat={galat} ket={ket}>
        {({ id }) => <DateTimePicker id={id} value={nilai} onChange={onUbah} />}
      </Medan>
    </BagianMedan>
  );
}
