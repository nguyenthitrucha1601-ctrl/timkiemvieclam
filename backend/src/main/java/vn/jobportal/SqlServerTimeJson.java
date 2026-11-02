package vn.jobportal;

import java.sql.Timestamp;
import java.time.ZoneOffset;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import tools.jackson.core.JsonGenerator;
import tools.jackson.databind.JacksonModule;
import tools.jackson.databind.SerializationContext;
import tools.jackson.databind.ValueSerializer;
import tools.jackson.databind.module.SimpleModule;

/** DATETIME2 audit values are UTC civil fields, regardless of the JVM/JDBC timezone. */
@Configuration
@ConditionalOnProperty(name="app.sqlserver-utc",havingValue="true")
public class SqlServerTimeJson {
    @Bean
    JacksonModule sqlServerUtcTimestamps() {
        SimpleModule module=new SimpleModule("SqlServerUtcTimestamps");
        module.addSerializer(Timestamp.class,new ValueSerializer<Timestamp>() {
            @Override
            public void serialize(Timestamp value,JsonGenerator output,SerializationContext context) {
                output.writeString(value.toLocalDateTime().atOffset(ZoneOffset.UTC).toString());
            }
        });
        return module;
    }
}
