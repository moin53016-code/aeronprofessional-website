BEGIN;

-- CHECK EXISTING OWNER ACCOUNTS

DO $$
BEGIN
    IF (
        SELECT COUNT(*)
        FROM "admin_users"
        WHERE "role" = 'OWNER'
    ) > 1 THEN
        RAISE EXCEPTION
            'Multiple OWNER accounts exist. Resolve before migration.';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM "admin_users"
        WHERE "role" = 'OWNER'
          AND "isActive" = false
    ) THEN
        RAISE EXCEPTION
            'Inactive OWNER account found. Resolve before migration.';
    END IF;

    IF EXISTS (
        SELECT LOWER("email")
        FROM "admin_users"
        GROUP BY LOWER("email")
        HAVING COUNT(*) > 1
    ) THEN
        RAISE EXCEPTION
            'Duplicate case-insensitive admin emails found.';
    END IF;
END;
$$;

-- FIRST-LOGIN PASSWORD CHANGE

ALTER TABLE "admin_users"
ADD COLUMN "mustChangePassword"
BOOLEAN NOT NULL DEFAULT false;

-- CASE-INSENSITIVE UNIQUE EMAIL

CREATE UNIQUE INDEX
    "admin_users_email_ci_key"
ON "admin_users" (LOWER("email"));

-- ALLOW ONLY ONE OWNER ACCOUNT

CREATE UNIQUE INDEX
    "admin_users_single_owner_key"
ON "admin_users" ("role")
WHERE "role" = 'OWNER';

-- OWNER MUST REMAIN ACTIVE

ALTER TABLE "admin_users"
ADD CONSTRAINT "admin_users_owner_active_check"
CHECK (
    "role" <> 'OWNER'
    OR (
        "isActive" = true
        AND "mustChangePassword" = false
    )
);

-- PROTECT PERMANENT OWNER IDENTITY

CREATE FUNCTION protect_aeron_owner()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN

        IF OLD."role" = 'OWNER' THEN
            RAISE EXCEPTION
                'The permanent OWNER account cannot be deleted.';
        END IF;

        RETURN OLD;
    END IF;

    IF OLD."role" = 'OWNER' THEN

        IF NEW."role" <> 'OWNER'
           OR NEW."isActive" = false
           OR NEW."id" IS DISTINCT FROM OLD."id"
        THEN
            RAISE EXCEPTION
                'The permanent OWNER account cannot be demoted, disabled or replaced.';
        END IF;

    ELSIF NEW."role" = 'OWNER' THEN

        RAISE EXCEPTION
            'Existing accounts cannot be promoted to OWNER.';

    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER "protect_aeron_owner_trigger"
BEFORE UPDATE OR DELETE
ON "admin_users"
FOR EACH ROW
EXECUTE FUNCTION protect_aeron_owner();

COMMIT;