"""Stage 2: propagate levels through the dependency graph."""

RANK = {"none": 0, "patch": 1, "minor": 2, "major": 3}


def propagate(levels, deps, private, versions):
    """Final level per package. deps: name -> dependency names; private: names that are never released."""
    final = {}

    def resolve(name):
        if name in final:
            return final[name]
        if name in private:
            final[name] = "none"
            return "none"
        level = levels[name]
        for dep in deps[name]:
            if dep in private:
                continue
            dep_level = resolve(dep)
            if dep_level == "major":
                floor = "patch" if versions[name].startswith("0.") else "minor"
            elif dep_level in ("minor", "patch"):
                floor = "patch"
            else:
                floor = "none"
            if RANK[floor] > RANK[level]:
                level = floor
        final[name] = level
        return level

    for name in sorted(levels):
        resolve(name)
    return dict(sorted(final.items()))
