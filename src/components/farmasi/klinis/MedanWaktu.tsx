import { DateTimePicker } from "@/components/shared/inputs/DateTimePicker";
import { Medan } from "@/components/shared/Medan";
import { BagianMedan } from "./BagianMedan";

export function MedanWaktu({ awalan, label, nilai, onUbah, galat }: {
  awalan: string;
  label: string;
  nilai: string;
  onUbah: (nilai: string) => void;
  galat?: string;
}) {
  return (
    <BagianMedan awalan={awalan} medan="waktu">
      <Medan id={`${awalan}-waktu`} label={label} galat={galat}>
        {({ id }) => <DateTimePicker id={id} value={nilai} onChange={onUbah} />}
      </Medan>
    </BagianMedan>
  );
}
