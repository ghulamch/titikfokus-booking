export function HorizonBands({ thin = false }) {
  const h = thin ? "h-1.5 sm:h-2" : "h-3 sm:h-3.5";
  return (
    <div className="relative w-full select-none overflow-hidden" aria-hidden="true">
      <div className={`${h} w-full bg-[#F6B93B]`} />
      <div className={`${h} w-full bg-[#E87A24]`} />
      <div className={`${h} w-full bg-[#DF4A26]`} />
      <div className={`${h} w-full bg-[#9C231B]`} />
    </div>
  );
}
