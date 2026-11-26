import com.examhub.exception.DuplicateEntryException;
import com.examhub.exception.ExamHubException;
import com.examhub.exception.NegativeValueException;
import com.examhub.exception.StudentNotFoundException;
import com.examhub.exception.ValueOutOfRangeException;

/** Evidence tool for the required ExamHub custom exceptions. */
public final class CustomExceptionDemo {

    private CustomExceptionDemo() {
        // Demo class.
    }

    public static void main(String[] args) {
        report(new NegativeValueException("CA mark"));
        report(new ValueOutOfRangeException("Exam mark", "0", "60"));
        report(new DuplicateEntryException("Student 3 is listed twice."));
        report(new StudentNotFoundException(999));
    }

    private static void report(ExamHubException error) {
        System.out.println("CLASS=" + error.getClass().getSimpleName()
                + " | CODE=" + error.getCode()
                + " | HTTP=" + error.getHttpStatus()
                + " | MESSAGE=" + error.getFriendlyMessage());
    }
}
