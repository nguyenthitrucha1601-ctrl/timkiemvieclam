package vn.jobportal;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.Map;
import java.util.TimeZone;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

class SqlServerTimeJsonTest {
    @Test
    void naiveUtcDatabaseValuesSerializeIdenticallyAcrossJvmTimezones() {
        TimeZone original=TimeZone.getDefault();
        try {
            JsonMapper json=JsonMapper.builder().addModule(new SqlServerTimeJson().sqlServerUtcTimestamps()).build();
            for (String zone:new String[]{"UTC","Asia/Ho_Chi_Minh","America/New_York"}) {
                TimeZone.setDefault(TimeZone.getTimeZone(zone));
                Timestamp value=Timestamp.valueOf(LocalDateTime.of(2026,10,12,1,30,4,123456000));
                assertEquals("{\"created_at\":\"2026-10-12T01:30:04.123456Z\"}",json.writeValueAsString(Map.of("created_at",value)));
            }
        } finally {
            TimeZone.setDefault(original);
        }
    }
}
