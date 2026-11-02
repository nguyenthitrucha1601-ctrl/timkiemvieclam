package vn.jobportal;

/** The same eligibility rule is used for public discovery and new candidate actions. */
public final class JobVisibility {
    private JobVisibility() {}

    // All callers alias jobs as j. Account locking does not overwrite either job status.
    public static String publicSql(DatabaseTime time) {
        return "j.status='OPEN' AND j.moderation_status='ALLOWED'"
        + " AND (j.expires_at IS NULL OR j.expires_at>="+time.todaySql()+")"
        + " AND EXISTS (SELECT 1 FROM companies visibility_company JOIN users visibility_owner"
        + " ON visibility_owner.id=visibility_company.owner_id"
        + " WHERE visibility_company.id=j.company_id AND visibility_owner.status='ACTIVE')";
    }
}
