package vn.jobportal.legacy;

import java.sql.Statement;
import java.sql.Timestamp;
import java.util.List;
import java.util.Map;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Service;
import vn.jobportal.ApiException;

/** Ánh xạ schema 13 bảng sang contract JSON của giao diện. Không tạo view/bảng phụ. */
@Service
@Profile("legacy13")
public class LegacyData {
    public static final String JOB_FROM=" FROM TinTuyenDung j JOIN NhaTuyenDung n ON n.MaNTD=j.MaNTD JOIN CongTy c ON c.MaCongTy=n.MaCongTy JOIN NguoiDung u ON u.MaNguoiDung=n.MaNTD JOIN DanhMucNghe d ON d.MaDanhMuc=j.MaDanhMuc JOIN DiaDiem l ON l.MaDiaDiem=j.MaDiaDiem ";
    public static final String ELIGIBLE="j.TrangThai=N'Dang tuyen' AND CAST(j.NgayHetHan AS DATE)>=CAST(CURRENT_TIMESTAMP AS DATE) AND u.TrangThai=N'HoatDong'";
    public static final String AVAILABILITY="CASE WHEN j.TrangThai=N'Da dong' THEN 'CLOSED' WHEN j.TrangThai=N'Het han' OR CAST(j.NgayHetHan AS DATE)<CAST(CURRENT_TIMESTAMP AS DATE) THEN 'EXPIRED' WHEN u.TrangThai<>N'HoatDong' THEN 'UNAVAILABLE' ELSE 'OPEN' END";
    public static final String VIP_SQL="COALESCE((SELECT MAX(CASE WHEN o.MaGoi=3 THEN 2 ELSE 1 END) FROM GoiDichVuDangKy s JOIN GoiDichVuDonHang o ON o.MaDon=s.MaDon WHERE s.MaCongTy=c.MaCongTy AND s.NoiBat=1 AND s.BatDau<=CURRENT_TIMESTAMP AND s.KetThuc>CURRENT_TIMESTAMP),0)";
    public static final String JOB_SELECT="SELECT j.MaTin AS id,j.MaNTD AS employer_id,c.MaCongTy AS company_id,c.TenCongTy AS company_name,c.MoTa AS company_description,c.Logo AS company_logo,j.TieuDe AS title,j.MoTaCongViec AS description,j.YeuCau AS requirements,j.QuyenLoi AS benefits,l.TinhThanhPho AS location,l.QuanHuyen AS district,j.DiaChiChiTiet AS address,d.TenDanhMuc AS category,j.MaDanhMuc AS category_id,j.MaDiaDiem AS location_id,j.LoaiHinh AS work_type,j.CapBac AS level,j.SoLuongTuyen AS headcount,j.MucLuongMin AS salary_min,j.MucLuongMax AS salary_max,CASE j.TrangThai WHEN N'Dang tuyen' THEN 'OPEN' WHEN N'Het han' THEN 'EXPIRED' ELSE 'CLOSED' END AS status,j.NgayDang AS created_at,CAST(j.NgayHetHan AS DATE) AS expires_at,"+VIP_SQL+" AS is_vip";
    public static final String COMPANY_SELECT="SELECT MaCongTy AS id,TenCongTy AS name,MoTa AS description,DiaChi AS location,Website AS website,QuyMo AS size,NganhNghe AS industry,Logo AS logo FROM CongTy";
    public static final String APPLICATION_SELECT="SELECT a.MaUngTuyen AS id,a.MaTin AS job_id,a.MaHoSo AS resume_id,a.GhiChu AS message,a.GhiChu AS note,a.NgayUngTuyen AS created_at,CASE a.TrangThai WHEN N'Cho duyet' THEN 'NEW' WHEN N'Da xem' THEN 'VIEWED' WHEN N'Phong van' THEN 'INTERVIEW' WHEN N'Tu choi' THEN 'REJECTED' ELSE 'HIRED' END AS status,j.TieuDe AS title,j.TieuDe AS job_title,c.TenCongTy AS company_name,r.TenHoSo AS resume_title,r.FileDinhKem AS file_path,v.HoTen AS full_name,v.Email AS email";
    public static final String APPLICATION_DETAILS=",c.MaCongTy AS company_id,l.TinhThanhPho AS location,l.QuanHuyen AS district,j.DiaChiChiTiet AS address,j.LoaiHinh AS work_type,j.MucLuongMin AS salary_min,j.MucLuongMax AS salary_max,CAST(j.NgayHetHan AS DATE) AS expires_at,"+AVAILABILITY+" AS job_availability";
    public static final String APPLICATION_FROM=" FROM UngTuyen a JOIN HoSo r ON r.MaHoSo=a.MaHoSo JOIN NguoiDung v ON v.MaNguoiDung=r.MaUngVien JOIN TinTuyenDung j ON j.MaTin=a.MaTin JOIN NhaTuyenDung n ON n.MaNTD=j.MaNTD JOIN CongTy c ON c.MaCongTy=n.MaCongTy JOIN NguoiDung u ON u.MaNguoiDung=n.MaNTD JOIN DiaDiem l ON l.MaDiaDiem=j.MaDiaDiem ";
    private final JdbcTemplate db;
    public LegacyData(JdbcTemplate db) { this.db=db; }

    public long insert(String sql,Object... values) {
        GeneratedKeyHolder key=new GeneratedKeyHolder();
        db.update(connection -> {
            var statement=connection.prepareStatement(sql,Statement.RETURN_GENERATED_KEYS);
            for (int i=0;i<values.length;i++) statement.setObject(i+1,values[i]);
            return statement;
        },key);
        // H2 also returns generated DATETIME defaults; SQL Server returns the identity.
        return key.getKeys().values().stream().filter(Number.class::isInstance)
            .map(Number.class::cast).findFirst().orElseThrow().longValue();
    }

    public Map<String,Object> one(String sql,Object... values) {
        var rows=db.queryForList(sql,values);
        if (rows.isEmpty()) throw new ApiException(HttpStatus.NOT_FOUND,"Không tìm thấy dữ liệu.");
        return localTimes(rows.get(0));
    }

    public List<Map<String,Object>> rows(String sql,Object... values) {
        var rows=db.queryForList(sql,values);
        rows.forEach(LegacyData::localTimes);
        return rows;
    }

    private static Map<String,Object> localTimes(Map<String,Object> row) {
        row.replaceAll((key,value)->value instanceof Timestamp timestamp ? timestamp.toLocalDateTime()
            : value instanceof java.sql.Date date ? date.toLocalDate() : value);
        return row;
    }

    public long companyId(long employer) {
        return ((Number)one("SELECT MaCongTy FROM NhaTuyenDung WHERE MaNTD=?",employer).get("MaCongTy")).longValue();
    }

    public void notify(long user,String type,String body) {
        db.update("INSERT INTO ThongBao(MaNguoiDung,LoaiThongBao,NoiDung) VALUES (?,?,?)",user,type,body.length()>450 ? body.substring(0,450) : body);
    }

    public static void bad(String message) { throw new ApiException(HttpStatus.BAD_REQUEST,message); }
    public static void changed(int count) {
        if (count==0) throw new ApiException(HttpStatus.NOT_FOUND,"Không tìm thấy dữ liệu thuộc quyền của bạn.");
    }
}
