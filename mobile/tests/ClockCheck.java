import com.melody4u.calendar.ReminderClock;
import java.time.*;
import java.util.TimeZone;

public class ClockCheck {
    public static void main(String[] args) {
        TimeZone.setDefault(TimeZone.getTimeZone("Europe/Prague"));
        int checks=0;
        for (LocalDate day=LocalDate.of(2026,1,1);day.getYear()<=2036;day=day.plusDays(1)) {
            for(int lead:new int[]{0,1,3,7}) {
                long expected=day.minusDays(lead).atTime(9,15).atZone(ZoneId.systemDefault()).toInstant().toEpochMilli();
                long got=ReminderClock.INSTANCE.at(day.getYear(),day.getMonthValue(),day.getDayOfMonth(),lead,"09:15");
                if(expected!=got)throw new AssertionError(day+" / "+lead);
                checks++;
            }
        }
        if(ReminderClock.INSTANCE.at(2027,2,29,1,"09:15")!=null) throw new AssertionError("Invalid date");
        System.out.println("Native time calculations passed: "+checks+" + invalid leap day");
    }
}
