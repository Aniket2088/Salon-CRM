package com.salonsuite.security;

import com.salonsuite.common.exception.ApiException;
import com.salonsuite.user.User;
import org.springframework.stereotype.Component;

/**
 * Branch scoping for every request. Head-office users (no branch assigned) can
 * work across all branches; branch users are locked to their own branch.
 */
@Component
public class BranchAccess {

    public void require(User user, Long branchId) {
        if (user.getBranch() == null) {
            return;
        }
        if (branchId == null || !user.getBranch().getId().equals(branchId)) {
            throw ApiException.forbidden("You only have access to your assigned branch.");
        }
    }

    /** Returns the effective branch filter for a list/search endpoint. */
    public Long scope(User user, Long requestedBranchId) {
        if (user.getBranch() == null) {
            return requestedBranchId;
        }
        if (requestedBranchId != null && !user.getBranch().getId().equals(requestedBranchId)) {
            throw ApiException.forbidden("You only have access to your assigned branch.");
        }
        return user.getBranch().getId();
    }

    public boolean canSeeAllBranches(User user) {
        return user.getBranch() == null;
    }
}
